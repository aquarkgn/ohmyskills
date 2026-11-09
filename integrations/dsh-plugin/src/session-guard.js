// Executes BEFORE the panel bundle. If the carrier loads this plugin's bundle
// twice in one renderer session (hot reload / re-import), the second
// `window.__ModuleLoader__.load({ id })` throws "duplicate factory registration"
// inside client-modules and aborts web boot. Patched at runtime: the loader keeps
// the first registration and silences duplicates instead of throwing.
(function installSessionGuard(marker) {
	if (typeof window === "undefined" || !window.__ModuleLoader__ || window.__ModuleLoader__[marker]) return;
	var loader = window.__ModuleLoader__;
	var original = loader.load;
	var seen = Object.create(null);
	loader.load = function guardedLoad(module) {
		var id = module && module.id;
		if (id) {
			if (seen[id]) return;
			seen[id] = true;
		}
		return original.apply(this, arguments);
	};
	loader[marker] = true;
})("__ohmySkillsDedupe");
