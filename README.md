# VS Code extension for ioBroker javascript adapter

[ioBroker](https://www.iobroker.net/) is a mighty IoT platform and enables you to write custom scripts with its [JavaScript adapter](https://github.com/ioBroker/ioBroker.javascript). 

This extension for [Visual Studio Code](https://code.visualstudio.com/) enables you to develop the scripts completely in Visual Studio Code, without the need of the web interface.

![Script Explorer](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/script-explorer.gif)

## Features

Open the command palette (<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> OR <kbd>F1</kbd>) and type `iobroker: ` to see all available commands.

Connect to your ioBroker instance by invoking the command `iobroker: Connect to ioBroker`. You can see the process in the gif above. If your connection fails, check the created file `.iobroker-config.json` and re-run the command `iobroker: Connect to ioBroker` for another connection attempt. 

If `.iobroker-config.json` is found in the root of your workspace, the extension automatically starts a connection attempt.

### Password protected ioBroker installations

If your ioBroker installation is protected via password, the extension will ask for it during the connection attempt. The username is stored in the config file `.iobroker-config.json` and the password is stored in the VS Code internal secret storage. If the password was changed, the extension will automatically ask for the new one. It might be necessary to restart VS Code in the case supplying the new password fails.

### Disconnect / Logout

Use the command `iobroker: Logout from ioBroker` to disconnect from ioBroker and delete all stored credentials (username and password). This is useful when switching to a different ioBroker instance or when credentials need to be reset.

### Type definitions

If you choose to configure ioBroker type definitions, the current definitions are downloaded from [GitHub](https://github.com/ioBroker/ioBroker.javascript/blob/master/src/lib/javascript.d.ts). Additionally a `tsconfig.json` is created
(if it does not exist yet) with the necessary settings. This enables Visual Studio Code to know
the [ioBroker specific javascript functions](https://github.com/ioBroker/ioBroker.javascript/blob/master/docs/en/javascript.md).

### View: Script explorer
The script explorer can be found in the activity bar behind the ioBroker logo. It shows all scripts, which are on the configured iobroker server. If the script content differs on the local disk from the remote version on the
ioBroker server, a star (*) is shown next to the script name.

Click on a script to show its contents. If the script is not downloaded yet, only a preview is opened.

Every time a script object is changed, the script explorer refreshes its view. You can also manually refresh it by clicking the refresh button in the Script Explorer title bar. If the connection was lost, clicking refresh will automatically attempt to reconnect.

### View: Changed scripts
The *Changed scripts* view can be found in the activity bar behind the ioBroker logo. It shows all scripts, where the local version differs from the server version. Only scripts which are on local disk and already uploaded to the server are shown *(This might change in the future)*.

The same scripts are also shown in the script explorer marked with a star.

### Download scripts
Either download only one script (`iobroker: Download script`) or all scripts at once (`iobroker: Download all scripts`). To download a single script you have the following options:

* Go to the script explorer and press the download button next to the script you want to download
* Use the command `iobroker: Download script`. This command is only for updating an existing script as it downloads the script in the active text editor.

### Upload scripts
To upload a single script you have the following options:

* Go to the script explorer and press the upload button. This will only work, if the script resides on your disk.
* Use the command `iobroker: Upload script`. This command uploads the script in the active text editor.

Only scripts residing on local disk can be uploaded. Scripts which are marked as *remote only* in script explorer can be viewed by clicking on it, but changes cannot be uploaded.

#### Replace secrets from `.env` on upload
Before uploading a script, the extension can replace placeholders with values from an `.env` file in your workspace root.

Use the placeholder pattern `__IOBROKER_SECRET_<KEY>__` in your script and define `<KEY>` in `.env`.

Example:

```js
const apiToken = "__IOBROKER_SECRET_API_TOKEN__";
```

`.env`:

```ini
API_TOKEN=super-secret-token
```

Uploaded script source:

```js
const apiToken = "super-secret-token";
```

If `.env` is missing or a key is not found, the placeholder stays unchanged.

### Start/Stop scripts
To start/stop a single script you have the following options:

* Go to the script explorer and press the start or stop button.
* Use the command `iobroker: Start script`, respectively `iobroker: Stop script`. This command starts/stops the script in the active text editor.

### Show diff between local and server version of a script
Use the diff button in either the script explorer or the changed scripts view to show a diff of all the changes made locally.

### Move scripts
Scripts can be moved from one directory to another on your ioBroker server. Moving a script over the VS Code file browser is not supported yet.

Scripts can only be moved over the script explorer. Right click on the script you want to move, select `Move` and choose the directory you want the script to move to.
If the script is synced to your local disk, it will also be moved there.

### Rename scripts

Scripts can be renamed via the script explorer. Right click on the script you want to rename and select `Rename`. The script is renamed on the ioBroker server and, if it is synced to your local disk, the local file is renamed as well.

### Create scripts and subdirectories
Right click on an existing directory to create a new file in this directory or in the root directory. It is possible to create subdirectories, TypeScript files and JavaScript files. Newly created scripts are immediately uploaded to
the server as stopped scripts.

### Delete scripts
Scripts can be deleted on your ioBroker server via the script explorer. Right click on a script, select `Delete` and confirm that the script shall be really be deleted. If the script is synced to
your local disk, it will also be deleted there.

### Delete directories recursively
Directories can be deleted on your ioBroker server via the script explorer. Right click on a directory and select `Delete` and confirm that the directory and ALL of its content shall be deleted. If the directory is synced to your disk it will be deleted with all of its content.

### Change JS Instance
The JS Instance for a script can be changed over the script explorer. Right click on a script and select `Change instance` via a quick pick.

![JS Instance Number](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/js-instance-nr.jpg)

### Show script logging
Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>U</kbd> to open the "Output" view. Open the drop-down and select `ioBroker (all)` or `ioBroker (current script)`.

* `ioBroker (all)`: As long as a connection to ioBroker exists, this will show the output of all scripts.
* `ioBroker (current script)`: As long as a connection to ioBroker exists, this will show only the outputs of the script in the currently active tab. This output gets not cleared, if the tab is changed. If you need to 
clear the output use Visual Studio's `Clear Output` feature.

To keep the script log on disk (e.g. for grep or AI coding agents), set `"mirrorIoBrokerJavaScriptLog": true` in `.iobroker-config.json`. All lines of `ioBroker (all)` are then appended to `.iobroker/javascript-live.log` in the workspace (configurable via `ioBrokerLogMirrorRelativePath`). The path must stay inside the workspace; absolute paths, non-string values, and `..` segments that leave the workspace are rejected. Paths that resolve outside the workspace through symlinks or junctions are rejected. Each mirrored line starts with one ISO timestamp taken from the ioBroker log event (`ts`). When the file exceeds `ioBrokerLogMirrorMaxSizeMb` (default 10), it is rotated once to `<name>.1`. Lines arriving during rotation are buffered (up to 500 lines / 1 MiB) and written after the new file is opened; only overflow is dropped and marked in the file. Consider adding the mirror file to `.gitignore`.

### Hover over state id string to show value

Hover over any string with a full state id to show current data of the state:

![State Hover Info](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/state-hover-info.jpg)

This only works for states and not for channels.

### Auto completion (IntelliSense) of iobroker state ids

Type `.` inside any string to trigger the IntelliSense menu. If the string contains parts of
an ioBroker state id (for example `admin.0.`), IntelliSense will show all states/channels/devices/... under the
given partial state id. In case of `admin.0.` it will look like this:

![State Id auto completion](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/state-id-auto-completion.jpg)

If you press <kbd>.</kbd> instead of <kbd>enter</kbd> to select an item the next item will appear automatically.

The whole auto completion process in action:

![State Id auto completion](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/state-id-auto-completion.gif)

### Add name of ioBroker object/state id as comment

Sometimes it is hard to remember the meaning of a generic ioBroker object/state id. To make this easier
the name of an id can be added as comment via code action.

Put your cursor within a valid id and open the code actions menu (click on the light bulb or press <kbd>Ctrl</kbd>+<kbd>.</kbd>) and select `Add iobroker state name as comment`. The entry will only appear if the state id is valid.

![State name code action](https://media.githubusercontent.com/media/nokxs/iobroker-javascript-vs-code-extension/main/doc/iobroker-state-id-name-code-action.jpg)


## Extension Settings

After the first activation a `.iobroker-config.json` file is created in the root directory of your workspace. It contains all settings.

> Current limitation: Hot reloading the settings is currently not supported. After changing a setting, restart VS Code.

### Available settings

An example with all available settings can be found [here](./doc/.iobroker-config.json).

| Key           | Description           | Mandatory | Default |
|---------------|-----------------------|-----------|---------|
| `ioBrokerUrl` | The url has to be prefixed with http/https. Specify no port here. | Yes |  |
| `socketIoPort` | Use the port of the admin adapter (usually 8081). Do not use the port of the socket.io Adapter (usually 8084) as this will not work, because of missing permissions. | Yes | |
| `scriptRoot` | Relative directory path, which is used as root of ioBroker scripts. | Yes | |
| `adminVersion` | The admin version to connect to. Valid values: `Admin4`, `Admin5`, `Admin6`, `Admin7` | Yes | |
| `autoReconnect` | Should a lost connection be automatically be restored? | No | true |
| `allowSelfSignedCertificate` | Is it allowed to connect to a self signed certificate? | No | false |
| `username` | The user name for ioBroker. Only necessary for password protected ioBroker installations | No | |
| `collectDebugLog` | Should the debug log be created directly on start up? | No | false |
| `mirrorIoBrokerJavaScriptLog` | Should the script log (`ioBroker (all)`) also be appended to a file in the workspace? | No | false |
| `ioBrokerLogMirrorRelativePath` | Path of the log mirror file, relative to the workspace root. Must be a string and stay inside the workspace. | No | ".iobroker/javascript-live.log" |
| `ioBrokerLogMirrorMaxSizeMb` | Rotate the mirror file to `<name>.1` when it exceeds this size in megabytes. | No | 10 |
| `scriptExplorer.collapseDirectoriesOnStartup` | Should the directories in the script explorer be collapsed on startup. | No | true |
| `scriptExplorer.revealCurrentScript` | Should the script of the active editor automatically be selected and revealed in the script explorer? | No | true |
| `autoUpload` | Automatically upload scripts on save? | No | false |
| `scriptAutoRun` | Automatically start a uploaded script? | No | false |
| `forceLogin` | Should login detection be skipped and login to ioBroker be forced? Works only with admin version >= 7.6.2 | No | false |
| `iobrokerNodeTypesVersion` | Specify the version of @types/node to use for TypeScript definitions. Check [available versions on npm](https://www.npmjs.com/package/@types/node?activeTab=versions) to find a suitable version. Use the version number without the 'v' prefix (e.g., "20.14.10"). | No | "20.14.10" |
| `aiTools` | Expose the extension to AI agents as an MCP server with language model tools. See [MCP server (optional)](#mcp-server-optional). | No | false |

### Admin versions
The extension currently supports the following Admin versions:

- Admin4 (**Deprecated** Some features like password protected installations are not supported)
- Admin5
- Admin6
- Admin7

## MCP server (optional)

The extension can act as an MCP server and expose its functionality to AI agents (for example
GitHub Copilot agent mode) as
[language model tools](https://code.visualstudio.com/api/extension-guides/ai/tools).
The server is **opt-in** and disabled by default.

**Enable:** select `iobroker: Enable/disable MCP server (AI tools)` from the `...` menu of the
ioBroker view (same place as `iobroker: Download all scripts`), run it from the command palette,
or set `"aiTools": true` in `.iobroker-config.json`. The flag is watched, so editing the file by
hand takes effect without restarting VS Code. Running the command again disables the server.

| Tool | Purpose |
|------|---------|
| `iobroker_get_scripts` | List directories and scripts (ids, paths, dirty state) |
| `iobroker_get_script_content` | Read the source of one script |
| `iobroker_get_changed_scripts` | List scripts whose local file differs from the server |
| `iobroker_get_js_instances` | List javascript adapter instances |
| `iobroker_get_state` | Read the current value of an ioBroker state |
| `iobroker_get_states` | Read up to 50 states in one call |
| `iobroker_get_objects` | Browse objects below an id, filtered by type, role or text |
| `iobroker_get_logs` | Read and filter a tail of a host log |
| `iobroker_upload_script` | Upload one script to ioBroker |
| `iobroker_upload_all_changed_scripts` | Upload all changed scripts |
| `iobroker_download_script` | Download one script to disk |
| `iobroker_start_script` | Start (enable) a script on ioBroker |
| `iobroker_stop_script` | Stop (disable) a script on ioBroker |
| `iobroker_create_script` | Create a script on the server and as a local file |
| `iobroker_create_directory` | Create a directory on the server and as a local folder |
| `iobroker_rename_script` | Rename a script on the server and on disk |
| `iobroker_move_script` | Move a script to another directory |
| `iobroker_delete_script` | Delete a script on the server and on disk |
| `iobroker_delete_directory` | Delete an empty directory on the server and on disk |

Keep in mind:

- VS Code always shows a confirmation dialog the first time an extension tool is invoked. You can
  choose "Always Allow" per tool to reduce the prompts. For extension tools there is currently no
  way to suppress it for read-only tools.
- Tools never connect or log in on their own. If the connection is lost, the tool reports
  `not_connected` and you have to run `iobroker: Connect to ioBroker`.
- Like the commands, the tools work on the files on disk. Unsaved editor content is not uploaded;
  `iobroker_download_script` refuses to overwrite a file with unsaved changes.
- Disabling the flag hides the tools and they refuse to run, even if a chat participant invokes
  them directly.
- `iobroker_get_logs` requests up to 500 recent log lines (100 by default) and then filters whole
  entries by minimum severity, source, and text. Continuation lines such as stack traces stay with
  their entry, and the response is capped at 30,000 characters. If multiple hosts are configured,
  pass `hostId`. Logs may contain sensitive information.

For the standalone MCP server (not the VS Code extension tools), `iobroker_get_history` reads
historical values of a state from a history adapter (`influxdb.0`, `history.0`, ...). It is
read-only, normalizes ISO-8601/Unix-ms time inputs, defaults to the last 24 hours, and caps the
result to 5000 points.

### Standalone MCP server (remote only)

The extension also ships a real MCP server as a separate npm package,
[`@liofly/iobroker-mcp`](https://www.npmjs.com/package/@liofly/iobroker-mcp). It speaks the Model
Context Protocol over stdio, talks to ioBroker directly and needs no local workspace, no script
files and no extension installation. Any MCP client can start it with `npx`.

The server has the same version as the extension, supports the same ioBroker Admin versions
(Admin 5, 6 and 7; Admin 4 only degraded, as in the extension) and does not need the extension to
be installed.

Configuration is environment only; there is no config file and no command line flag that carries
a value:

| Variable | Required | Default | Meaning |
|---|---|---|---|
| `IOBROKER_MCP_URL` | yes | – | `http://host:8081` or `https://host:8081` (including the admin port) |
| `IOBROKER_MCP_USERNAME` | when login is enabled | – | ioBroker user |
| `IOBROKER_MCP_PASSWORD` | when login is enabled | – | ioBroker password |
| `IOBROKER_MCP_ALLOW_SELF_SIGNED` | no | `false` | accept self signed certificates for `https://` |
| `IOBROKER_MCP_READ_ONLY` | no | `false` | expose the `get_*` tools only |
| `IOBROKER_MCP_SCRIPT_AUTO_RUN` | no | `false` | enable a script right after it was created |
| `IOBROKER_MCP_WRITABLE_STATES` | no | – | `;` separated glob patterns of writable state ids; unset or empty disables `iobroker_set_states` |
| `IOBROKER_MCP_LOG_LEVEL` | no | `info` | stderr diagnostics: `error`, `warn`, `info`, `debug`, `silly` |

`IOBROKER_MCP_WRITABLE_STATES` is fail closed and uses the ioBroker glob rules: `*` matches any
sequence including dots (`0_userdata.0.*` covers the whole subtree), `?` matches exactly one
character and everything else is literal. The separator is `;` because an ioBroker id cannot
contain it. Without the variable the server advertises 18 tools and `iobroker_set_states` is
hidden; with it the server advertises 19. The read-only mode hides `iobroker_set_states` as well.

The server exposes 19 tools: the `get_*` read tools of the extension plus
`iobroker_get_writable_states`, `iobroker_set_states`, `start_script`, `stop_script`,
`create_script`, `create_directory`, `rename_script`, `move_script`, `delete_script`,
`delete_directory` and `iobroker_update_script_source`. The four sync tools
(`upload_*`, `download_script`, `get_changed_scripts`) do not exist, because there is nothing
local to upload, download or compare. `iobroker_update_script_source` replaces the upload flow:
read with `iobroker_get_script_content`, send the complete new source. `iobroker_get_history` reads
historical values from a history adapter (influxdb/history/sql) for a time range. `iobroker_set_states`
writes only state values (never object definitions) and only states that match the allowlist;
`iobroker_get_writable_states` lists the configured patterns and the existing states they match.

`--version`, `--check` and `--help` are the only command line flags. `--check` validates the
environment, prints a redacted summary to stderr and exits `0` or `2` without connecting.

#### Client setup

| Client | Configuration | Notes |
|---|---|---|
| OpenChamber | UI form: command plus environment variables | plain text in its configuration; scope the entry to one project |
| VS Code (Copilot agent mode) | `.vscode/mcp.json`, `servers.<name>`, `type: "stdio"` | `inputs` with `promptString` and `password: true` keeps the secret in VS Code |
| Claude Desktop | `claude_desktop_config.json`, `mcpServers.<name>` | plain text file |
| Claude Code (CLI) | `claude mcp add <name> -- npx ... -e KEY=VALUE` | plain text user configuration |
| Cursor | `~/.cursor/mcp.json` or `.cursor/mcp.json` | plain text file |
| Any MCP SDK host | `StdioClientTransport({ command, args, env })` | about ten lines of code |

The process contract: stdio transport, per-server environment variables, and a tool call timeout
of at least 45 seconds (the server answers at 30 seconds). The password is never accepted as a
command line argument; clients without an `env` field need a wrapper script.

Example for OpenChamber:

```
Command:
npx
-y
@liofly/iobroker-mcp@1.15.1

Environment variables:
IOBROKER_MCP_URL       = http://192.168.1.10:8081
IOBROKER_MCP_USERNAME  = admin
IOBROKER_MCP_PASSWORD  = <password>

Optional:
IOBROKER_MCP_READ_ONLY = true
```

Pin the version (`@1.15.0` instead of `@latest`) so the tool surface does not change between
sessions. Changing the ioBroker password requires updating the variable and restarting the server;
the server re-authenticates silently otherwise. Treat every tool result as untrusted input and
keep confirmations enabled for write tools: instructions embedded in a script or a log line
cannot be filtered reliably on the server side.

## Debug Log

To help diagnose connection or runtime issues, the extension can write a debug log file.

**Enable via command:** Open the command palette and run `iobroker: Start/Stop collecting debug log`. Run it again to stop collecting. The log is appended to an existing file each time collecting starts.

**Enable on startup:** Set `"collectDebugLog": true` in `.iobroker-config.json` to start collecting automatically when the extension connects.

**Log file location:** The log is written to `debug.log` in the root of your workspace.

## Known Issues

If you got any problems, please open a GitHub issue.

### Scripts show up as "only local" and "only remote" after upgrading

Some versions of the extension replaced the digits `6` and `9` with `_` when deriving the script id from the file name. A file called `Pump69.js` therefore got the id `script.js.Pump__` and did not match the script on the server, so the script explorer listed it as both *only local* and *only remote*.

This is fixed, but scripts that were uploaded with such an id keep it on the server. To repair them, rename the affected script in the ioBroker admin UI (or in the explorer, which renames it on the server) so the id matches the file name again. Afterwards delete the leftover id that only exists on the server.

## Release Notes

See the section [Releases on Github](https://github.com/nokxs/iobroker-javascript-vs-code-extension/releases) for release notes.
