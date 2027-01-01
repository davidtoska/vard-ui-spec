# Roadmap

This package is kept [stable](stability.md). It gets fixes, better messages and support for newer versions of vard-ui-format. Before 1.0.0 it needs a format that is ready to be frozen, and interfaces written by people and by AI for services they had not seen.

What is not settled is in the [changelog](../CHANGELOG.md#open-questions). Everything else is tried somewhere else first:

| Idea | Could end up in |
|---|---|
| `vard-ui diff`: what a change to an interface means, as `vard diff` does for a service | here |
| Names of screens checked in the editor, in `open`, `after` and `link` | here |
| A label for a filter, and a filter that chooses among the rows of a view | vard-ui-format first |
| Rows of a relation to many, shown inside the row they belong to | vard-ui-format first |
| The default of an input shown in the form | a renderer |
| Renderers for other frameworks than React | repositories of their own |
| Themes: colours, fonts and icons | a renderer, and perhaps a format of its own |

## Notes for a renderer

- Send the browser only the names and types of the service, never its rules.
- Write the screens again on every run, and leave the theme alone after the first.
- Keep the params of a screen in the address, so that a screen can be linked to.
- Show the message of the service for an error of a command, and keep what the user typed.
