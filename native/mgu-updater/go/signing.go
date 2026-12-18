package main

// Trust: the updater installs only from catalogs signed under the root keys
// it ships (updater.conf trust_keys). release/sign.js signs; this verifies.
//
// Keys and roles (after TUF):
//   root     offline keys, the only ones the updater ships: keys/<keyId>.pem.
//            They sign nothing but delegations; root_threshold of them must
//            sign each one.
//   catalog  an online key a delegation names: it signs the catalog, which
//            expires within days and is signed again before then, so a car
//            fed an old catalog finds out it is stale.
//
// A signed catalog is a catalog.json (release/README.md) with:
//   "issued"      ISO time it was signed; a source's catalog older than the
//                 last one accepted from it is refused
//   "expires"     ISO time after which it is refused (clock_grace_s later:
//                 the unit's clock can lag)
//   "delegation"  { keyId, publicKey (PEM), serial, expires, signatures }:
//                 the catalog key, vouched for by the root keys; a lower
//                 serial than one already accepted is refused, so a newer
//                 delegation retires a stolen catalog key
//   "signatures"  [{ alg: "ES256", keyId, value (base64 DER) }]
//   "revoked"     [{ id, version, reason }]: recalled versions, kept once
//                 accepted, for every source
//
// Without a delegation, root_threshold root keys sign the catalog itself.
// Every signature is ECDSA P-256 with SHA-256 over the object without its
// "signatures", as JSON.stringify writes it. Every artifact is checked
// against the size and sha256 the catalog lists when it is downloaded, so
// the signatures cover the packages too.

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

const sigAlg = "ES256"

var keyIDRe = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{0,63}$`)

type trustState struct {
	Sources map[string]trustSource `json:"sources"`
	Serial  float64                `json:"serial"`
	Revoked map[string]string      `json:"revoked"`
}

type trustSource struct {
	Issued string `json:"issued"`
	KeyID  string `json:"keyId"`
}

// trustPolicy: updater.conf's trust settings, the root keys and what was
// accepted so far.
type trustPolicy struct {
	// required: every source's catalog is checked; builtinOnly: only the
	// built-in source's (require_signed = builtin), the others list as they are
	required    bool
	builtinOnly bool
	threshold   int
	graceMs     float64
	keys        map[string]*ecdsa.PublicKey
	stateFile   string
	state       trustState
	now         func() float64
}

func newTrustPolicy(conf map[string]string) *trustPolicy {
	p := &trustPolicy{
		required:  strings.TrimSpace(conf["require_signed"]) == "all" || strings.TrimSpace(conf["require_signed"]) == "builtin",
		threshold: 1,
		graceMs:   3 * 86400 * 1000,
		keys:      map[string]*ecdsa.PublicKey{},
		stateFile: conf["trust_state"],
		now:       nowMs,
	}
	p.builtinOnly = strings.TrimSpace(conf["require_signed"]) == "builtin"
	if n, err := strconv.Atoi(strings.TrimSpace(conf["root_threshold"])); err == nil && n > 1 {
		p.threshold = n
	}
	if g := strings.TrimSpace(conf["clock_grace_s"]); g != "" {
		f, _ := strconv.ParseFloat(g, 64)
		p.graceMs = max(0, f) * 1000
	}
	if p.stateFile == "" && conf["state_dir"] != "" {
		p.stateFile = filepath.Join(conf["state_dir"], "trust.json")
	}
	if dir := conf["trust_keys"]; dir != "" {
		p.keys = loadRootKeys(dir)
	}
	if b, err := os.ReadFile(p.stateFile); err == nil {
		_ = json.Unmarshal(b, &p.state)
	}
	if p.state.Sources == nil {
		p.state.Sources = map[string]trustSource{}
	}
	if p.state.Revoked == nil {
		p.state.Revoked = map[string]string{}
	}
	return p
}

// loadRootKeys: the P-256 public keys in dir, by file name without .pem.
func loadRootKeys(dir string) map[string]*ecdsa.PublicKey {
	keys := map[string]*ecdsa.PublicKey{}
	names, _ := os.ReadDir(dir)
	for _, n := range names {
		id, ok := strings.CutSuffix(n.Name(), ".pem")
		if !ok || !keyIDRe.MatchString(id) {
			continue
		}
		if b, err := os.ReadFile(filepath.Join(dir, n.Name())); err == nil {
			if k := parsePublicKey(string(b)); k != nil {
				keys[id] = k
			}
		}
	}
	return keys
}

func parsePublicKey(text string) *ecdsa.PublicKey {
	b, _ := pem.Decode([]byte(text))
	if b == nil || b.Type != "PUBLIC KEY" {
		return nil
	}
	k, err := x509.ParsePKIXPublicKey(b.Bytes)
	if err != nil {
		return nil
	}
	ek, ok := k.(*ecdsa.PublicKey)
	if !ok || ek.Curve != elliptic.P256() {
		return nil
	}
	return ek
}

// sigHolds: whether obj carries a valid signature by keyID under key.
func sigHolds(obj ordObj, keyID string, key *ecdsa.PublicKey) bool {
	sigs, _ := obj.get("signatures")
	for _, x := range arrOf(sigs) {
		s, ok := x.(ordObj)
		if !ok {
			continue
		}
		id, _ := s.get("keyId")
		alg, _ := s.get("alg")
		val, _ := s.get("value")
		v, isStr := val.(string)
		if id != keyID || alg != sigAlg || !isStr {
			continue
		}
		der, err := base64.StdEncoding.DecodeString(v)
		if err != nil {
			return false
		}
		sum := sha256.Sum256([]byte(jsStringify(obj.copy().del("signatures"))))
		return ecdsa.VerifyASN1(key, sum[:], der)
	}
	return false
}

// rootSigners: the distinct root keys whose signature on obj holds, sorted.
// Distinct by the key itself: one key under two file names counts once
// toward root_threshold.
func (p *trustPolicy) rootSigners(obj ordObj) []string {
	var ids []string
	for id, k := range p.keys {
		if sigHolds(obj, id, k) {
			ids = append(ids, id)
		}
	}
	sort.Strings(ids)
	seen := map[string]bool{}
	distinct := ids[:0]
	for _, id := range ids {
		der, err := x509.MarshalPKIXPublicKey(p.keys[id])
		if err != nil || seen[string(der)] {
			continue
		}
		seen[string(der)] = true
		distinct = append(distinct, id)
	}
	return distinct
}

func arrOf(v any) []any {
	a, _ := v.([]any)
	return a
}

func ordStr(o ordObj, k string) (string, bool) {
	v, _ := o.get(k)
	s, ok := v.(string)
	return s, ok
}

// parseISO: an ISO time as Date.parse reads what toISOString writes, in ms.
func parseISO(v any) (float64, bool) {
	s, ok := v.(string)
	if !ok {
		return 0, false
	}
	for _, layout := range []string{time.RFC3339Nano, "2006-01-02"} {
		if t, err := time.Parse(layout, s); err == nil {
			return float64(t.UnixMilli()), true
		}
	}
	return 0, false
}

// trustRefusal: why a source's catalog is refused; kind is what the Store shows
// for it: "unsigned", "expired", "replayed" or "untrusted".
type trustRefusal struct{ kind, msg string }

func (r *trustRefusal) Error() string { return r.msg }

type verified struct {
	keyID  string
	serial float64
}

// verify: whether catalog holds under the root keys at p.now().
func (p *trustPolicy) verify(cat ordObj) (*verified, error) {
	sigs, _ := cat.get("signatures")
	if len(arrOf(sigs)) == 0 {
		return nil, &trustRefusal{"unsigned", "the catalog is not signed"}
	}
	issuedV, _ := cat.get("issued")
	expiresV, _ := cat.get("expires")
	_, okIssued := parseISO(issuedV)
	expires, okExpires := parseISO(expiresV)
	if !okIssued || !okExpires {
		return nil, errors.New("the signed catalog has no issued or expiry time")
	}
	now := p.now()
	out := &verified{}
	if dv, has := cat.get("delegation"); has && dv != nil {
		d, ok := dv.(ordObj)
		keyID, _ := ordStr(d, "keyId")
		pub, _ := ordStr(d, "publicKey")
		serialV, _ := d.get("serial")
		serial, isNum := serialV.(float64)
		dExpV, _ := d.get("expires")
		dExp, okExp := parseISO(dExpV)
		if !ok || !keyIDRe.MatchString(keyID) || pub == "" || !isNum || !(serial >= 1) || !okExp {
			return nil, errors.New("the catalog's delegation is malformed")
		}
		if roots := p.rootSigners(d); len(roots) < p.threshold {
			return nil, fmt.Errorf("the catalog key %s is vouched for by %d of the %d root keys needed", keyID, len(roots), p.threshold)
		}
		if now > dExp+p.graceMs {
			return nil, &trustRefusal{"expired", fmt.Sprintf("the catalog key %s expired %s", keyID, jsStr(dExpV))}
		}
		if serial < p.state.Serial {
			return nil, fmt.Errorf("the catalog key %s (serial %s) was replaced by serial %s", keyID, jsNum(serial), jsNum(p.state.Serial))
		}
		key := parsePublicKey(pub)
		if key == nil || !sigHolds(cat, keyID, key) {
			return nil, fmt.Errorf("the catalog signature by %s does not match its content", keyID)
		}
		out.keyID, out.serial = keyID, serial
	} else {
		roots := p.rootSigners(cat)
		if len(roots) < p.threshold {
			var named []string
			known := false
			for _, x := range arrOf(sigs) {
				s, _ := x.(ordObj)
				id, _ := ordStr(s, "keyId")
				named = append(named, id)
				known = known || p.keys[id] != nil
			}
			if known {
				return nil, fmt.Errorf("the catalog signature does not match its content, or fewer than %d root keys signed it", p.threshold)
			}
			return nil, fmt.Errorf("the catalog is signed with an unknown key (%s)", strings.Join(named, ", "))
		}
		out.keyID = strings.Join(roots, "+")
	}
	if now > expires+p.graceMs {
		return nil, &trustRefusal{"expired", fmt.Sprintf("the catalog expired %s: the source serves a stale catalog", jsStr(expiresV))}
	}
	return out, nil
}

type recall struct{ id, version, reason string }

// revokedOf: a catalog's checked "revoked" list.
func revokedOf(cat ordObj) ([]recall, error) {
	v, has := cat.get("revoked")
	if !has {
		return nil, nil
	}
	list, ok := v.([]any)
	if !ok {
		return nil, &trustRefusal{"untrusted", "refused: the catalog's revoked list is malformed"}
	}
	var out []recall
	for _, x := range list {
		r, _ := x.(ordObj)
		id, okID := ordStr(r, "id")
		ver, _ := ordStr(r, "version")
		reasonV, hasReason := r.get("reason")
		reason, okReason := reasonV.(string)
		if r == nil || !okID || !isSemver(ver) || (hasReason && !okReason) {
			return nil, &trustRefusal{"untrusted", "refused: the catalog's revoked list is malformed"}
		}
		if reason == "" {
			reason = "recalled"
		}
		out = append(out, recall{id, ver, jsSlice(reason, 200)})
	}
	return out, nil
}

func (p *trustPolicy) save() {
	if p.stateFile == "" {
		return
	}
	b, err := json.MarshalIndent(p.state, "", " ")
	if err != nil {
		return
	}
	if err := mkdirp(filepath.Dir(p.stateFile), 0o755); err == nil {
		// kept in memory when it cannot be written: written at the next accept
		_ = writeAtomic(p.stateFile, string(b)+"\n")
	}
}

// checks: whether a source's catalog must be signed.
func (p *trustPolicy) checks(sourceID string) bool {
	return p.required && (!p.builtinOnly || sourceID == selfSourceID)
}

// check: a source's listing, refused (with why) unless its catalog holds;
// recalled versions are left out of it.
func (p *trustPolicy) check(l *listing, sourceID string) error {
	if !p.checks(sourceID) {
		return nil
	}
	if l == nil || l.Mode != "catalog" {
		return &trustRefusal{"unsigned", "SCOC Store installs only from signed catalogs: this source has no catalog.json"}
	}
	if l.Signed == nil {
		return &trustRefusal{"unsigned", "refused: the catalog is not signed"}
	}
	v, err := parseOrdered(l.Signed)
	cat, ok := v.(ordObj)
	if err != nil || !ok {
		return &trustRefusal{"unsigned", "refused: the catalog is not signed"}
	}
	got, err := p.verify(cat)
	if err != nil {
		kind := "untrusted"
		var r *trustRefusal
		if errors.As(err, &r) {
			kind = r.kind
		}
		return &trustRefusal{kind, "refused: " + err.Error()}
	}
	issued, _ := ordStr(cat, "issued")
	at, _ := parseISO(issued)
	if last, ok := parseISO(p.state.Sources[sourceID].Issued); ok && at < last {
		return &trustRefusal{"replayed", fmt.Sprintf("refused: the catalog was issued %s, before the one already accepted (%s)", issued, p.state.Sources[sourceID].Issued)}
	}
	revoked, err := revokedOf(cat)
	if err != nil {
		return err
	}
	p.state.Sources[sourceID] = trustSource{Issued: issued, KeyID: got.keyID}
	if got.serial > p.state.Serial {
		p.state.Serial = got.serial
	}
	for _, r := range revoked {
		if _, seen := p.state.Revoked[r.id+"@"+r.version]; !seen {
			p.state.Revoked[r.id+"@"+r.version] = r.reason
		}
	}
	p.save()
	kept := l.Components[:0:0]
	for _, c := range l.Components {
		if why, recalled := p.state.Revoked[str(c, "id")+"@"+str(c, "version")]; recalled {
			l.Skipped = append(l.Skipped, fmt.Sprintf("%s@%s recalled: %s", str(c, "id"), str(c, "version"), why))
			continue
		}
		kept = append(kept, c)
	}
	l.Components = kept
	return nil
}
