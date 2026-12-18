package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The catalogs in testdata/signing are signed by js/signing.js (make.js), as release/sign.js signs.

const fixtureKeys = "../test/fixtures/signing"

func at(t *testing.T, iso string) float64 {
	ms, ok := parseISO(iso)
	if !ok {
		t.Fatalf("bad time %s", iso)
	}
	return ms
}

func policyFor(t *testing.T, keys string, conf map[string]string) *trustPolicy {
	c := map[string]string{"require_signed": "all", "trust_keys": keys, "trust_state": filepath.Join(t.TempDir(), "trust.json")}
	for k, v := range conf {
		c[k] = v
	}
	p := newTrustPolicy(c)
	p.now = func() float64 { return at(t, "2026-12-06T12:00:00.000Z") }
	return p
}

func listingOf(t *testing.T, name string) *listing {
	b, err := os.ReadFile(filepath.Join("testdata", "signing", name))
	if err != nil {
		t.Fatal(err)
	}
	p, err := parseCatalog(b)
	if err != nil {
		t.Fatalf("%s: %v", name, err)
	}
	return catalogListing(p)
}

func wantRefused(t *testing.T, err error, part string) {
	t.Helper()
	if err == nil || !strings.Contains(err.Error(), part) {
		t.Fatalf("want an error with %q, got %v", part, err)
	}
}

func TestSigningRootKeys(t *testing.T) {
	keys := loadRootKeys(fixtureKeys)
	if len(keys) != 1 || keys["test-key"] == nil {
		t.Fatalf("want test-key alone, got %v", keys)
	}
}

func TestSigningRootSigned(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	if err := p.check(listingOf(t, "direct.json"), "s"); err != nil {
		t.Fatal(err)
	}
}

func TestSigningTampered(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	l := listingOf(t, "direct.json")
	l.Signed = []byte(strings.Replace(string(l.Signed), "\"size\": 1000", "\"size\": 1001", 1))
	wantRefused(t, p.check(l, "s"), "does not match its content")
	l = listingOf(t, "direct.json")
	l.Signed = []byte(strings.Replace(string(l.Signed), "2026-12-10", "2027-12-10", 1))
	wantRefused(t, p.check(l, "s"), "does not match its content")
}

func TestSigningStrangers(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	wantRefused(t, p.check(listingOf(t, "stranger.json"), "s"), "unknown key (other-key)")
	wantRefused(t, p.check(listingOf(t, "stranger-as-root.json"), "s"), "does not match its content")
}

func TestSigningUnsigned(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	l, err := parseCatalog([]byte(`{"schema":2,"components":[]}`))
	if err != nil {
		t.Fatal(err)
	}
	wantRefused(t, p.check(catalogListing(l), "s"), "not signed")
	wantRefused(t, p.check(&listing{Mode: "repo"}, "s"), "has no catalog.json")
	wantRefused(t, p.check(&listing{Mode: "catalog"}, "s"), "not signed")
}

func TestSigningOff(t *testing.T) {
	p := policyFor(t, fixtureKeys, map[string]string{"require_signed": "off"})
	if err := p.check(&listing{Mode: "repo"}, "s"); err != nil {
		t.Fatal(err)
	}
}

func TestSigningBuiltinOnly(t *testing.T) {
	p := policyFor(t, fixtureKeys, map[string]string{"require_signed": "builtin"})
	if err := p.check(&listing{Mode: "repo"}, "other-repo"); err != nil {
		t.Fatalf("another source lists unsigned: %v", err)
	}
	wantRefused(t, p.check(&listing{Mode: "repo"}, selfSourceID), "has no catalog.json")
	wantRefused(t, p.check(&listing{Mode: "catalog"}, selfSourceID), "not signed")
	if err := p.check(listingOf(t, "direct.json"), selfSourceID); err != nil {
		t.Fatalf("the built-in source's signed catalog: %v", err)
	}
}

func TestSigningExpiry(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	// expires 2026-12-10T10:00; taken for clock_grace_s (3 days) after
	p.now = func() float64 { return at(t, "2026-12-13T09:00:00.000Z") }
	if err := p.check(listingOf(t, "direct.json"), "s"); err != nil {
		t.Fatal(err)
	}
	p.now = func() float64 { return at(t, "2026-12-13T11:00:00.000Z") }
	wantRefused(t, p.check(listingOf(t, "direct.json"), "s"), "stale catalog")
	p = policyFor(t, fixtureKeys, map[string]string{"clock_grace_s": "0"})
	p.now = func() float64 { return at(t, "2026-12-10T11:00:00.000Z") }
	wantRefused(t, p.check(listingOf(t, "direct.json"), "s"), "stale catalog")
}

func TestSigningDelegation(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	if err := p.check(listingOf(t, "delegated.json"), "s"); err != nil {
		t.Fatal(err)
	}
	// serial 2 seen: a catalog key of serial 1 is retired, on every source
	wantRefused(t, p.check(listingOf(t, "delegated-serial1.json"), "other"), "was replaced by serial 2")
	// an older catalog from the same source
	wantRefused(t, p.check(listingOf(t, "delegated-older.json"), "s"), "before the one already accepted")
	if err := p.check(listingOf(t, "delegated-older.json"), "another"); err != nil {
		t.Fatalf("another source has no catalog accepted yet: %v", err)
	}
	// kept across starts
	q := newTrustPolicy(map[string]string{"require_signed": "all", "trust_keys": fixtureKeys, "trust_state": p.stateFile})
	q.now = p.now
	wantRefused(t, q.check(listingOf(t, "delegated-serial1.json"), "s"), "was replaced by serial 2")
}

func TestSigningThreshold(t *testing.T) {
	two := t.TempDir()
	for _, f := range []string{"test-key.pem", "root2/root-2.pem"} {
		b, err := os.ReadFile(filepath.Join(fixtureKeys, f))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(two, filepath.Base(f)), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	p := policyFor(t, two, map[string]string{"root_threshold": "2"})
	wantRefused(t, p.check(listingOf(t, "delegated.json"), "s"), "vouched for by 1 of the 2 root keys needed")
	if err := p.check(listingOf(t, "delegated-two-roots.json"), "s"); err != nil {
		t.Fatal(err)
	}
	wantRefused(t, p.check(listingOf(t, "direct.json"), "t"), "fewer than 2 root keys")
}

// One root key under two file names is one key: it does not meet a threshold of 2 alone.
func TestSigningThresholdSameKeyTwice(t *testing.T) {
	dup := t.TempDir()
	b, err := os.ReadFile(filepath.Join(fixtureKeys, "test-key.pem"))
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range []string{"test-key.pem", "test-key-copy.pem"} {
		if err := os.WriteFile(filepath.Join(dup, n), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	p := policyFor(t, dup, map[string]string{"root_threshold": "2"})
	wantRefused(t, p.check(listingOf(t, "delegated-same-key-twice.json"), "s"), "vouched for by 1 of the 2 root keys needed")
}

func TestSigningRecall(t *testing.T) {
	p := policyFor(t, fixtureKeys, nil)
	l := listingOf(t, "revoked.json")
	if err := p.check(l, "s"); err != nil {
		t.Fatal(err)
	}
	if len(l.Components) != 1 || str(l.Components[0], "id") != "scoc_other" {
		t.Fatalf("want scoc_other alone, got %v", l.Components)
	}
	if len(l.Skipped) != 1 || !strings.Contains(l.Skipped[0], "scoc_garage@1.0.0 recalled: drains the DME link") {
		t.Fatalf("want the recall said, got %v", l.Skipped)
	}
	// a stick with an older, validly signed catalog lists the recalled version: still left out
	l = listingOf(t, "delegated.json")
	if err := p.check(l, "usb"); err != nil {
		t.Fatal(err)
	}
	if len(l.Components) != 0 {
		t.Fatalf("recalled version listed again: %v", l.Components)
	}
}
