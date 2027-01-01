# Releasing a version

This package and [vard-ui-format](https://github.com/davidtoska/vard-ui-format) always have the same version, and are released together. vard-ui-format comes first, and `vard-ui-spec` x.y.z builds on `vard-ui-format` x.y.z. If only one of them has changed, the other gets the new number too, and its changelog says so. The largest change in either of them decides the number.

All work happens on `main`. Every release has a git tag, and both repositories are tagged in the same go. Never leave a version tagged in only one of them. What the numbers mean is in [stability](stability.md#versions).

1. [Release vard-ui-format](https://github.com/davidtoska/vard-ui-format/blob/main/docs/releasing.md) with the new version.
2. Set the same version in `package.json`, both for this package and in the tag of `vard-ui-format`, and run `pnpm install`. Give `vard-format` the tag that vard-ui-format names. Set the version and date in `CHANGELOG.md`, and the version in `README.md` and `docs/getting-started.md`.
3. Run `pnpm check`. It fails if the versions are different. If `api.txt`, `examples/tasks/vard-ui.json` or `examples/tasks/service.ts` has changed, a person must have approved it.
4. Push to `main`, and wait for CI to pass.
5. Tag that commit, and push the tag:

   ```sh
   git tag -a v0.2.0 -m "vard-ui-spec 0.2.0"
   git push origin v0.2.0
   ```

6. To publish on npm, do it from the tag with `pnpm publish`. vard-ui-format must be there first, and `package.json` must name its version instead of a tag on GitHub.

**A tag is never moved or deleted**, and a published version is never replaced. A mistake is fixed in a new version.

## When the format has changed

A new key or component in vard-ui/1 needs a way to write it here, a place in [the guide](guide.md), and a line in `api.txt`. Until then `compile` passes the key on as it is written, and the validator decides.
