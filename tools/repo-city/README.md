---
title: GitHub Repository City
description: Explore code and history in 3D
category: Developer Tools
---

# GitHub Repository City

Open a public GitHub repository using its URL or `owner/name`. The built-in example is a simulated application with generated modules and twelve snapshots. It works without GitHub.

## Explore

Drag to orbit, Shift-drag or right-drag to pan, and pinch or scroll to zoom. Double-click a tower or select a file in the list to centre it. On the focused map use arrow keys, +/− and R. Press / to find a file. Use the curved arrows to undo or redo camera moves and selections.

Directories form districts. Height uses a square-root scale relative to the current snapshot with outlier clipping. Folder colours repeat after nine districts. Larger repositories show at most the first 1,500 files returned by the GitHub tree API. A truncated tree can omit files and distort comparisons.

## History

Load history adds up to eleven earlier snapshots per batch, up to 100 commits. Play animates the loaded sample oldest first. Changes count additions and modifications between adjacent loaded snapshots up to the displayed commit. This compares blobs by path, including renames as new files. Merged branches may include adjacent commits that are not parent and child. Layouts can shift as folders grow. Files edited together at least twice are listed in the inspector.

## Imports

Scan imports reads the next 100 eligible source files in the displayed snapshot. Source opens a file individually. Each file must be 250 kB or smaller. Yellow arcs point to the selected file's imports. Cyan arcs point from its importers. Up to 36 of each are drawn. Cycles use strongly connected components of the scanned graph.

The parser recognises common local imports in JavaScript, TypeScript, CSS and Python, plus local scripts and stylesheets in HTML. Root-relative links resolve from the repository root. Aliases, generated imports, comments, external packages and some module resolution rules can give missing or spurious connections. Branches is a rough count of control-flow keywords and logical operators, including those in comments and strings. Unscanned files use minimum height for these metrics.

## Data

The browser contacts GitHub’s public REST API for commit lists and file trees, and raw.githubusercontent.com for source. No token is needed. GitHub generally allows 60 anonymous API requests per hour per IP address. Opening a repository uses two requests. Each history batch uses one request plus one per additional snapshot. Save a project to avoid repeated requests.

Save downloads a JSON project with public paths, commit metadata, camera, selection and computed metrics. Source text is fetched again on demand. PNG exports the current city view. Only open projects that you trust.

## CPU profiles

Choose **Load CPU profile** to read a local V8 .cpuprofile for the selected snapshot. For example, run your own Node app with `node --cpu-prof app.js` and open the resulting profile here. The city matches file paths by suffix, so bundled code and files with shared names may give incomplete or ambiguous results.

Pink arcs show the busiest sampled caller-to-callee paths between files, up to 60 at a time. Selecting a participating file filters the display to its neighbours. Counts represent samples under each edge of the stack. A single sample can pass through several edges. This estimates activity, not the number of calls. Switching snapshots clears the profile and saved JSON excludes it.
