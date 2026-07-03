import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/pedidos")({
  component: PedidosPage,
  head: () => ({
    meta: [
      { title: "Meus Pedidos | Pontello Du Vin" },
      {
        name: "description",
        content:
          "Consulte seus pedidos de vinhos na Pontello Du Vin: status de entrega, itens e valores.",
      },
    ],
  }),
});

interface OrderItem {
  name: string;
  quantity: number;
  price: string;
}

interface Order {
  id: string;
  date: string;
  status: "Entregue" | "Em Processamento" | "Cancelado" | string;
  total: string;
  items: OrderItem[];
}

// Simulação de chamada à API do Wix
async function fetchWixOrders(): Promise<Order[]> {
  await new Promise((r) => setTimeout(r, 600));
  return [
    {
      id: "1042",
      date: "2026-06-28",
      status: "Entregue",
      total: "R$ 780,00",
      items: [
        { name: "Vinho Tinto Reserva Malbec", quantity: 2, price: "R$ 290,00" },
        { name: "Taça de Cristal Bordeaux", quantity: 1, price: "R$ 200,00" },
      ],
    },
    {
      id: "1041",
      date: "2026-06-24",
      status: "Em Processamento",
      total: "R$ 1.240,00",
      items: [
        { name: "Champagne Brut Millésimé", quantity: 2, price: "R$ 520,00" },
        { name: "Chocolate Amargo 85%", quantity: 4, price: "R$ 50,00" },
      ],
    },
    {
      id: "1038",
      date: "2026-06-10",
      status: "Cancelado",
      total: "R$ 340,00",
      items: [
        { name: "Vinho Branco Chardonnay", quantity: 1, price: "R$ 340,00" },
      ],
    },
    {
      id: "1030",
      date: "2026-05-30",
      status: "Entregue",
      total: "R$ 2.150,00",
      items: [
        { name: "Barolo DOCG 2018", quantity: 1, price: "R$ 1.450,00" },
        { name: "Decanter Cristal Handmade", quantity: 1, price: "R$ 700,00" },
      ],
    },
  ];
}

function statusStyles(status: string) {
  switch (status) {
    case "Entregue":
      return { bg: "#10B981", fg: "#FFFFFF" };
    case "Em Processamento":
      return { bg: "#F59E0B", fg: "#1a1a1a" };
    case "Cancelado":
      return { bg: "#EF4444", fg: "#FFFFFF" };
    default:
      return { bg: "#6B7280", fg: "#FFFFFF" };
  }
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function PedidosPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWixOrders()
      .then(setOrders)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{
        backgroundColor: "#F9FAFB",
        fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
        color: "#1a1a1a",
      }}
    >
      {/* Header */}
      <header
        style={{
          backgroundColor: "#1a1a1a",
          boxShadow: "0 2px 12px rgba(0,0,0,0.25)",
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link
            to="/pedidos"
            className="text-2xl tracking-wide"
            style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              color: "#B8860B",
              letterSpacing: "0.05em",
            }}
          >
            Pontello Du Vin
          </Link>
          <nav className="flex gap-8 text-sm">
            {["Home", "Meus Pedidos", "Contato"].map((label) => (
              <a
                key={label}
                href="#"
                className="transition-colors"
                style={{ color: "#FFFFFF" }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#B8860B")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#FFFFFF")}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
        <div className="mb-12 text-center">
          <h1
            className="text-4xl md:text-5xl"
            style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              color: "#1a1a1a",
              letterSpacing: "0.02em",
            }}
          >
            Meus Pedidos
          </h1>
          <div
            className="mx-auto mt-4 h-px w-16"
            style={{ backgroundColor: "#B8860B" }}
          />
          <p
            className="mt-4 text-sm"
            style={{ color: "#6B7280", letterSpacing: "0.05em" }}
          >
            Acompanhe seus pedidos e reviva cada seleção da nossa cave.
          </p>
        </div>

        {error && (
          <div
            className="rounded-md border p-6 text-center"
            style={{ borderColor: "#EF4444", color: "#EF4444" }}
          >
            {error}
          </div>
        )}

        {!error && orders === null && (
          <div className="text-center" style={{ color: "#6B7280" }}>
            Carregando pedidos…
          </div>
        )}

        {orders && orders.length === 0 && (
          <div className="text-center" style={{ color: "#6B7280" }}>
            Você ainda não realizou nenhum pedido.
          </div>
        )}

        {orders && orders.length > 0 && (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
            {orders.map((order) => {
              const s = statusStyles(order.status);
              return (
                <article
                  key={order.id}
                  className="flex flex-col rounded-lg border transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E5E7EB",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                  }}
                >
                  <header className="flex items-start justify-between gap-4 px-6 pt-6">
                    <h2
                      className="text-xl"
                      style={{
                        fontFamily: '"Playfair Display", Georgia, serif',
                        color: "#1a1a1a",
                      }}
                    >
                      Pedido #{order.id}
                    </h2>
                    <span
                      className="rounded-full px-3 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: s.bg,
                        color: s.fg,
                        letterSpacing: "0.04em",
                      }}
                    >
                      {order.status}
                    </span>
                  </header>

                  <div className="px-6 pt-4 text-sm" style={{ color: "#374151" }}>
                    <p>
                      <span style={{ color: "#6B7280" }}>Data:</span>{" "}
                      {formatDate(order.date)}
                    </p>
                    <p className="mt-1">
                      <span style={{ color: "#6B7280" }}>Total:</span>{" "}
                      <span
                        className="font-bold"
                        style={{ color: "#B8860B" }}
                      >
                        {order.total}
                      </span>
                    </p>
                  </div>

                  <hr
                    className="mx-6 my-5"
                    style={{ borderColor: "#E5E7EB" }}
                  />

                  <div className="px-6 pb-6">
                    <h3
                      className="mb-3 text-base"
                      style={{
                        fontFamily: '"Playfair Display", Georgia, serif',
                        color: "#1a1a1a",
                      }}
                    >
                      Itens
                    </h3>
                    <ul className="space-y-2 text-sm" style={{ color: "#374151" }}>
                      {order.items.map((it, i) => (
                        <li
                          key={i}
                          className="flex justify-between gap-4"
                        >
                          <span>
                            {it.quantity}x {it.name}
                          </span>
                          <span style={{ color: "#6B7280" }}>{it.price}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={{ backgroundColor: "#1a1a1a" }}>
        <div
          className="mx-auto max-w-6xl px-6 py-8 text-center text-sm"
          style={{ color: "#FFFFFF", letterSpacing: "0.05em" }}
        >
          © 2026 Pontello Du Vin. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  );
}
