# Roadmap

This package is kept [stable](stability.md). It gets fixes, better messages and support for newer versions of vard-ui-format. Before 1.0.0 it needs a format that is ready to be frozen, and interfaces written by people and by AI for services they had not seen.

What is not settled is in the [changelog](../CHANGELOG.md#open-questions). Everything else is tried somewhere else first. A label for a filter, a filter that chooses among the rows of a view, and rows of a relation to many inside the row they belong to, were here, and came with vard-ui/1 0.2.0.

| Idea | Could end up in |
|---|---|
| `vard-ui diff`: what a change to an interface means, as `vard diff` does for a service | here |
| Names of screens checked in the editor, in `open`, `after` and `link` | here |
| The type of a param and of an input in `service.ts`, and which of them are needed | here |
| `initial` of a filter without `field` and `output` in the editor | here |
| A second example, for a service where a view brings rows along | here |
| A value for now or today, and for the user who is signed in | vard-ui-format first |
| A title with a value in it, and the total of a list | vard-ui-format first |
| Options that depend on another field or another filter | vard-ui-format first |
| Pages, an order or actions for the rows a detail brings along | vard-ui-format first. Today it is a `list` with a view of its own |
| Renderers for other frameworks than React | repositories of their own |
| Themes: colours, fonts and icons | a renderer, and perhaps a format of its own |

## Notes for a renderer

- Send the browser only the names and types of the service, never its rules.
- Write the screens again on every run, and leave the theme alone after the first.
- Keep the params of a screen in the address, so that a screen can be linked to.
- Show the message of the service for an error of a command, and keep what the user typed.
