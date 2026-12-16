package main

// Running now: the installed apps of ours that run, the memory each one's
// processes hold and its start type, for the Store's Running now page;
// stopping one (app-stop); and the owner's choice of whether one starts
// with the head unit (start-type, the deploy tool's).

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"syscall"
	"time"
)

var vmRSSRe = regexp.MustCompile(`(?m)^VmRSS:\s+(\d+) kB`)

// uidProcs: the pids of the processes that run as each of uids, and the
// resident memory (kB) they hold.
func uidProcs(proc string, uids map[int]bool) (map[int][]int, map[int]int64) {
	pids, rss := map[int][]int{}, map[int]int64{}
	ents, err := os.ReadDir(proc)
	if err != nil {
		return pids, rss
	}
	for _, e := range ents {
		if !digitsRe.MatchString(e.Name()) {
			continue
		}
		info, err := e.Info()
		if err != nil {
			continue
		}
		uid := int(info.Sys().(*syscall.Stat_t).Uid)
		if !uids[uid] {
			continue
		}
		pid, _ := strconv.Atoi(e.Name())
		pids[uid] = append(pids[uid], pid)
		if b, err := os.ReadFile(filepath.Join(proc, e.Name(), "status")); err == nil {
			if m := vmRSSRe.FindSubmatch(b); m != nil {
				n, _ := strconv.ParseInt(string(m[1]), 10, 64)
				rss[uid] += n
			}
		}
	}
	return pids, rss
}

// memInfo: MemTotal and MemAvailable, in kB.
func memInfo(proc string) (total, avail int64) {
	b, err := os.ReadFile(filepath.Join(proc, "meminfo"))
	if err != nil {
		return 0, 0
	}
	get := func(key string) int64 {
		m := regexp.MustCompile(`(?m)^` + key + `:\s+(\d+) kB`).FindSubmatch(b)
		if m == nil {
			return 0
		}
		n, _ := strconv.ParseInt(string(m[1]), 10, 64)
		return n
	}
	return get("MemTotal"), get("MemAvailable")
}

// stoppable: why the app cannot be stopped, "" when it can. Locked.
func (u *updater) stoppable(id string) string {
	switch {
	case !contains(u.ownApps, id) || u.appUID[id] == 0:
		return id + " is not an installed app of ours"
	case id == u.conf["store_app"]:
		return id + " is this Store"
	case u.startRunning[id] == "autostart":
		return id + " starts with the head unit until its next start: the app manager starts it again"
	}
	return ""
}

// appsRunning: the reply to apps-running. Locked; scans /proc unlocked.
func (u *updater) appsRunning(reply replyFn) any {
	uids, of := map[int]bool{}, map[int]string{}
	for _, id := range u.ownApps {
		if uid := u.appUID[id]; uid > 0 {
			uids[uid], of[uid] = true, id
		}
	}
	proc := confOr(u.conf, "proc", "/proc")
	go func() {
		defer logPanic("apps-running")
		pids, rss := uidProcs(proc, uids)
		total, avail := memInfo(proc)
		u.locked(func() {
			apps := []any{}
			ids := []string{}
			for uid := range pids {
				ids = append(ids, of[uid])
			}
			sort.Strings(ids)
			for _, id := range ids {
				uid := u.appUID[id]
				apps = append(apps, O{"id": id, "memoryKB": rss[uid], "startType": orNullStr(u.startTypes[id]),
					"stoppable": u.stoppable(id) == ""})
			}
			reply(O{"type": "apps-running", "apps": apps, "memory": O{"totalKB": total, "availableKB": avail}})
		})
	}()
	return answeredLater
}

// stopGrace: how long an app has to end on SIGTERM before SIGKILL ends it.
const stopGrace = 3 * time.Second

// appStop: the app's processes sent SIGTERM, and SIGKILL those still
// running stopGrace later; the app manager starts it again when it is
// opened. Locked.
func (u *updater) appStop(id string) any {
	if why := u.stoppable(id); why != "" {
		return why
	}
	uid := u.appUID[id]
	pids, _ := uidProcs(confOr(u.conf, "proc", "/proc"), map[int]bool{uid: true})
	if len(pids[uid]) == 0 {
		return id + " is not running"
	}
	for _, pid := range pids[uid] {
		if err := syscall.Kill(pid, syscall.SIGTERM); err != nil && err != syscall.ESRCH {
			return fmt.Sprintf("%s: pid %d: %s", id, pid, err)
		}
	}
	u.log(fmt.Sprintf("%s: stopped (%d processes)", id, len(pids[uid])))
	sent := pids[uid]
	go func() {
		defer logPanic("app-stop")
		time.Sleep(stopGrace)
		left, _ := uidProcs(confOr(u.conf, "proc", "/proc"), map[int]bool{uid: true})
		killed := 0
		for _, pid := range left[uid] {
			if containsInt(sent, pid) && syscall.Kill(pid, syscall.SIGKILL) == nil {
				killed++
			}
		}
		if killed > 0 {
			u.locked(func() { u.log(fmt.Sprintf("%s: %d processes still running after SIGTERM: killed", id, killed)) })
		}
	}()
	return nil
}

func containsInt(list []int, v int) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

// requestStartType: the start type queued for the deploy tool. Locked.
func (u *updater) requestStartType(id string, type_ any) any {
	t, _ := type_.(string)
	if t != "autostart" && t != "manually" {
		return "start-type needs type autostart or manually"
	}
	if u.rebooting {
		return "the head unit is restarting"
	}
	unit := id
	if r, ok := u.resolved().get(id); ok {
		unit = unitOr(r.entry)
	}
	if !contains(u.ownApps, unit) {
		return id + " is not an installed app of ours"
	}
	if u.unitHmi() == "ID8" {
		return "on iDrive 8 the start type of an app is its own"
	}
	item := O{"op": "start-type", "id": id, "type": t}
	if unit != id {
		item["unit"] = unit
	}
	if refused := u.enqueue(item); refused != "" {
		return refused
	}
	u.changed()
	if u.busy == nil {
		u.next()
	}
	return nil
}

// setStartType: the deploy tool's start-type. Locked; returns when done.
func (u *updater) setStartType(item O) bool {
	id := str(item, "unit")
	if id == "" {
		id = str(item, "id")
	}
	u.busy = O{"id": item["id"], "op": "start-type", "phase": "install"}
	u.changed()
	if code := u.deployTool([]string{"start-type", id, str(item, "type"), "--yes"}); code != 0 && code != guardStopped {
		msg := "the start type is not changed"
		if u.deployError != "" {
			msg += ": " + u.deployError
		}
		u.log(fmt.Sprintf("%s: %s", id, msg))
		u.errors[str(item, "id")] = msg
	} else {
		u.log(fmt.Sprintf("%s: %s from the next start", id, str(item, "type")))
	}
	u.refresh(false)
	u.busy = nil
	u.changed()
	return false
}

// startTypeOut: an installed app of ours' start type in its state, null for anything else.
func startTypeOut(app bool, t string) any {
	if !app || t == "" {
		return nil
	}
	return t
}
