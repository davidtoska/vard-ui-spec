// A service with a relation to many rows, which the example service does not have: an order brings
// its lines along. The tests and the guide use it for `rows` of a detail, and for a filter that
// chooses among the rows of a view.
import { allow, command, defineService, e, entity, f, hasMany, view, write } from "vard-spec";

const open = { row: allow.authenticated() };

const Customer = entity("Customer", {
  fields: { name: f.string().length(1, 80) },
  visibility: { ...open, open: ["name"] },
});

const Product = entity("Product", {
  fields: { name: f.string().length(1, 80) },
  relations: { lines: hasMany("OrderLine", "product_id") },
  visibility: { ...open, open: ["name"] },
});

const Order = entity("Order", {
  fields: {
    customer_id: f.ref(Customer),
    number: f.string().length(1, 20),
    placed_at: f.timestamp(),
  },
  relations: { lines: hasMany("OrderLine", "order_id") },
  visibility: { ...open, open: ["customer_id", "number", "placed_at"] },
});

const OrderLine = entity("OrderLine", {
  fields: {
    order_id: f.ref(Order).onDelete("cascade"),
    product_id: f.ref(Product),
    quantity: f.int().min(1),
  },
  visibility: { ...open, open: ["order_id", "product_id", "quantity"] },
});

export default defineService({
  service: { id: "orders", name: "Orders", version: "1.0.0" },
  clients: { web: { label: "Web", auth: "session", actor_kind: "user", default_exposed: true } },
  roles: ["member"],
  entities: [Customer, Product, Order, OrderLine],
  views: [
    view("customer.list", { from: Customer, fields: ["id", "name"], sort_by: ["name"] }),
    view("order.list", {
      from: Order,
      params: { customer_id: f.uuid().optional(), since: f.timestamp().optional() },
      where: [
        e.given("param.customer_id", e.eq("row.customer_id", "param.customer_id")),
        e.given("param.since", e.gte("row.placed_at", "param.since")),
      ],
      fields: ["id", "number", "placed_at"],
      include: { customer: { fields: ["name"] } },
      sort_by: ["placed_at"],
    }),
    view("order.get", {
      from: Order,
      params: { order_id: f.uuid() },
      where: e.eq("row.id", "param.order_id"),
      fields: ["id", "number", "placed_at"],
      include: {
        customer: { fields: ["name"] },
        lines: { fields: ["quantity"], include: { product: { fields: ["name"] } } },
      },
    }),
    // Totals of related rows: how many lines there are for each quantity.
    view("product.sales", {
      from: Product,
      fields: ["id", "name"],
      include: { lines: { fields: ["quantity"], totals: { count: { op: "count" } } } },
      sort_by: ["name"],
    }),
  ],
  commands: [
    command("order.remove", {
      access: allow.authenticated(),
      input: { order_id: f.ref(Order) },
      target: { entity: Order, by: "order_id" },
      writes: [write.delete(Order)],
    }),
  ],
});
