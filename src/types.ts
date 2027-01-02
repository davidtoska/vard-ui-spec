// Writes the names of a service as a TypeScript type, for `interfaceFor<Service>(service)`.
import { commandInput, type VardDocument } from "vard-format";
import { viewFields, viewRelations } from "vard-ui-format";

const union = (names: readonly string[]) =>
  names.length ? names.map((name) => JSON.stringify(name)).join(" | ") : "never";

/**
 * The text of a TypeScript file with the names of a valid vard/1 document: its views with their
 * params, fields, sort orders and relations to many rows, its commands with their inputs and
 * outputs and errors, its enums and its choice sets. With `client`, only the views, commands and
 * choice sets that client may use are in it.
 */
export function serviceTypes(service: VardDocument, options: { client?: string } = {}): string {
  const { client } = options;
  const open = (def: { clients: string[] }) => client === undefined || def.clients.includes(client);
  const lines = (entries: [string, string][]) =>
    entries.length
      ? `{\n${entries.map(([k, v]) => `    ${JSON.stringify(k)}: ${v};\n`).join("")}  }`
      : "{}";

  const views = Object.entries<any>(service.views)
    .filter(([, def]) => open(def))
    .map(([name, def]): [string, string] => {
      // The rows of each relation to many that the view brings along, with the fields of one row.
      const relations = Object.entries(viewRelations(service, name)).map(
        ([relation, fields]) => `${JSON.stringify(relation)}: ${union(Object.keys(fields))}`,
      );
      return [
        name,
        `{ params: ${union(Object.keys(def.params ?? {}))}; fields: ${union(Object.keys(viewFields(service, name)))}; sort: ${union(def.sort_by ?? [])}; relations: ${relations.length ? `{ ${relations.join("; ")} }` : "{}"} }`,
      ];
    });
  const commands = Object.entries<any>(service.commands)
    .filter(([, def]) => open(def))
    .map(([name, def]): [string, string] => [
      name,
      `{ input: ${union(Object.keys(commandInput(service, name)))}; output: ${union(Object.keys(def.output ?? {}))}; errors: ${union(Object.keys(def.errors ?? {}))} }`,
    ]);
  const enums = Object.entries<any>(service.types ?? {}).map(([name, def]): [string, string] => [
    name,
    union(def.values),
  ]);
  const sets = Object.entries<any>(service.choice_sets ?? {})
    .filter(([, def]) => open(def))
    .map(([name]) => name);
  const { id, version } = service.service;
  const forClient = client === undefined ? "" : `, for the client "${client}"`;
  return `// Written by vard-ui types from the service "${id}" ${version}${forClient}. Do not edit.
export const service = { id: ${JSON.stringify(id)}, version: ${JSON.stringify(version)} } as const;

export type Service = {
  clients: ${union(client === undefined ? Object.keys(service.clients) : [client])};
  views: ${lines(views)};
  commands: ${lines(commands)};
  enums: ${lines(enums)};
  choice_sets: ${union(sets)};
};
`;
}
