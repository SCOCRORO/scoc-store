package main

// Beside another updater (README.md, "Beside another updater"): with
// updater.conf beside = <that updater's tool id>, this one runs next to it
// (scoc-updater next to mgu-store's mgu-updater), with its own folders,
// socket and Store app. It changes only what is its own: itself, its Store
// app and what it installed; whatever else is installed counts for
// requirements and shows, blocked, where a source lists it. While the other
// updater serves this one's Store app, this one stays idle.

import (
	"os"
	"path/filepath"
	"time"
)

// besideCheckEvery: how often a running updater beside another looks
// whether the other has come to serve its Store app.
var besideCheckEvery = time.Duration(envMs("MGU_UPDATER_BESIDE_CHECK_MS", 60000)) * time.Millisecond

// beside: the other updater's tool id, "" for the car's only updater.
func (u *updater) beside() string { return u.conf["beside"] }

// mine: id is this updater's to change.
func (u *updater) mine(id string) bool {
	return u.beside() == "" || id == self || id == u.conf["store_app"] || obj(u.origins[id]) != nil
}

// mineOnly: ids, without what is not this updater's.
func (u *updater) mineOnly(ids []string) []string {
	var out []string
	for _, id := range ids {
		if u.mine(id) {
			out = append(out, id)
		}
	}
	return out
}

// besideBlocked: why an installed component that is not this updater's
// does not install, update or go from here.
func (u *updater) besideBlocked(id string) string {
	return id + " is installed by " + u.beside() + ": it updates there"
}

// otherServes: the other updater's Store app (its updater.conf, then its
// updater.local.conf) is this one's.
func otherServes(conf map[string]string) bool {
	dir := filepath.Join(confOr(conf, "tool_root", "/var/opt"), conf["beside"])
	other := readConf(filepath.Join(dir, "current", "updater.conf"), map[string]string{})
	readConf(confOr(other, "local_conf", filepath.Join(dir, "updater.local.conf")), other)
	return other["store_app"] != "" && other["store_app"] == conf["store_app"]
}

// besideIdle: true when this updater is beside another that serves its
// Store app: it then serves nothing, and its socket and the socket's folder
// go (the Store talks to the updater whose socket folder is there).
func besideIdle(conf map[string]string) bool {
	if conf["beside"] == "" || !otherServes(conf) {
		return false
	}
	os.Remove(conf["socket"])
	os.Remove(filepath.Dir(conf["socket"]))
	logLine(conf["beside"] + " serves " + conf["store_app"] + ": " + self + " stays idle")
	return true
}

// watchBeside: the daemon ends once the other updater serves its Store app,
// so its service starts it again, idle.
func watchBeside(conf map[string]string) {
	if conf["beside"] == "" {
		return
	}
	go func() {
		for range time.Tick(besideCheckEvery) {
			if otherServes(conf) {
				logLine(conf["beside"] + " now serves " + conf["store_app"] + ": " + self + " ends")
				os.Exit(0)
			}
		}
	}()
}
