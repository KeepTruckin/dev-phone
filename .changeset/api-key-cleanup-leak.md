---
"@motive/plugin-dev-phone": patch
---

Delete the per-run API key on shutdown. When the CLI used account credentials, the plugin created a `dev-phone-*` key and then overwrote the profile with it, so shutdown and `--clear` decided no key had been created and left it behind. Closing the terminal (SIGHUP) now also runs cleanup, and `--clear` no longer deletes the key the current run is using.
