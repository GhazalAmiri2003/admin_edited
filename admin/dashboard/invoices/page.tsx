"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type FilterType = "today" | "month" | "3months" | "year";

type OrderRelation = {
    id: number;
    customer_first_name: string | null;
    customer_last_name: string | null;
    boat_type: string | null;
    service_title: string | null;
};

type PaymentRow = {
    id: number;
    order_id: number;
    amount: number;
    payment_status: string;
    payment_method: string | null;
    paid_at: string | null;
    created_at: string;

    customer_first_name: string | null;
    customer_last_name: string | null;
    boat_type: string | null;
    service_title: string | null;
};

type OrderOption = {
    id: number;
    customer_first_name: string | null;
    customer_last_name: string | null;
    boat_type: string | null;
    service_title: string | null;
    final_price: number | null;
};

type NewPaymentForm = {
    order_id: string;
    amount: string;
    payment_method: "cash" | "card" | "transfer" | "online";
    paid_at: string;
};

function getSingle<T>(value: T | T[] | null | undefined): T | null {
    if (!value) return null;
    return Array.isArray(value) ? value[0] ?? null : value;
}

function formatDate(dateString: string | null) {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("it-IT");
}

function getCustomerName(row: {
    customer_first_name: string | null;
    customer_last_name: string | null;
}) {
    return `${row.customer_first_name ?? ""} ${row.customer_last_name ?? ""}`.trim() || "-";
}

export default function InvoicesPage() {
    const [payments, setPayments] = useState<PaymentRow[]>([]);
    const [ordersOptions, setOrdersOptions] = useState<OrderOption[]>([]);
    const [filter, setFilter] = useState<FilterType>("month");
    const [showAddModal, setShowAddModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [newPayment, setNewPayment] = useState<NewPaymentForm>({
        order_id: "",
        amount: "",
        payment_method: "cash",
        paid_at: "",
    });

    const resetNewPayment = () => {
        setNewPayment({
            order_id: "",
            amount: "",
            payment_method: "cash",
            paid_at: "",
        });
    };

    const fetchPayments = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from("payments")
            .select(`
                id,
                order_id,
                amount,
                payment_status,
                payment_method,
                paid_at,
                created_at,
                orders (
                    id,
                    customer_first_name,
                    customer_last_name,
                    boat_type,
                    service_title
                )
            `)
            .order("paid_at", { ascending: false, nullsFirst: false });

        if (error) {
            console.error("Errore caricamento pagamenti:", error.message, error);
            setPayments([]);
            setLoading(false);
            return;
        }

        const rows: PaymentRow[] = ((data ?? []) as any[]).map((item) => {
            const order = getSingle<OrderRelation>(item.orders);

            return {
                id: item.id,
                order_id: item.order_id,
                amount:
                    item.amount !== null && item.amount !== undefined
                        ? Number(item.amount)
                        : 0,
                payment_status: item.payment_status ?? "",
                payment_method: item.payment_method ?? null,
                paid_at: item.paid_at ?? null,
                created_at: item.created_at,
                customer_first_name: order?.customer_first_name ?? null,
                customer_last_name: order?.customer_last_name ?? null,
                boat_type: order?.boat_type ?? null,
                service_title: order?.service_title ?? null,
            };
        });

        setPayments(rows);
        setLoading(false);
    };

    const fetchOrdersOptions = async () => {
        const { data: ordersData, error: ordersError } = await supabase
            .from("orders")
            .select(`
                id,
                customer_first_name,
                customer_last_name,
                boat_type,
                service_title,
                final_price,
                status
            `)
            .in("status", ["confirmed", "in_progress"])
            .order("id", { ascending: false });

        if (ordersError) {
            console.error("Errore caricamento ordini:", ordersError.message, ordersError);
            setOrdersOptions([]);
            return;
        }

        const { data: paidPaymentsData, error: paidPaymentsError } = await supabase
            .from("payments")
            .select("order_id")
            .eq("payment_status", "paid");

        if (paidPaymentsError) {
            console.error("Errore caricamento pagamenti già registrati:", paidPaymentsError.message, paidPaymentsError);
            setOrdersOptions([]);
            return;
        }

        const paidOrderIds = new Set(
            ((paidPaymentsData ?? []) as { order_id: number | null }[])
                .map((item) => item.order_id)
                .filter((id): id is number => id !== null)
        );

        const rows: OrderOption[] = ((ordersData ?? []) as any[])
            .filter((item) => !paidOrderIds.has(item.id))
            .map((item) => ({
                id: item.id,
                customer_first_name: item.customer_first_name ?? null,
                customer_last_name: item.customer_last_name ?? null,
                boat_type: item.boat_type ?? null,
                service_title: item.service_title ?? null,
                final_price:
                    item.final_price !== null && item.final_price !== undefined
                        ? Number(item.final_price)
                        : null,
            }));

        setOrdersOptions(rows);
    };

    useEffect(() => {
        void (async () => {
            await fetchPayments();
            await fetchOrdersOptions();
        })();
    }, []);

    const filtered = useMemo(() => {
        const now = new Date();

        return payments.filter((payment) => {
            const baseDate = payment.paid_at ?? payment.created_at;
            const date = new Date(baseDate);

            if (filter === "today") {
                return date.toDateString() === now.toDateString();
            }

            if (filter === "month") {
                return (
                    date.getMonth() === now.getMonth() &&
                    date.getFullYear() === now.getFullYear()
                );
            }

            if (filter === "3months") {
                const threeMonthsAgo = new Date();
                threeMonthsAgo.setMonth(now.getMonth() - 3);
                return date >= threeMonthsAgo;
            }

            if (filter === "year") {
                return date.getFullYear() === now.getFullYear();
            }

            return true;
        });
    }, [payments, filter]);

    const totalRevenue = filtered.reduce((sum, item) => sum + item.amount, 0);

    const removeInvoice = async (id: number) => {
        const ok = window.confirm("Vuoi eliminare questa fattura?");
        if (!ok) return;

        const targetPayment = payments.find((p) => p.id === id);

        const { error } = await supabase.from("payments").delete().eq("id", id);

        if (error) {
            console.error("Errore eliminazione pagamento:", error.message, error);
            alert(error.message || "Errore durante l'eliminazione.");
            return;
        }

        if (targetPayment?.order_id) {
            await supabase
                .from("orders")
                .update({ status: "confirmed" })
                .eq("id", targetPayment.order_id)
                .eq("status", "completed");
        }

        await fetchPayments();
        await fetchOrdersOptions();
    };

    const createInvoice = async () => {
        if (!newPayment.order_id || !newPayment.amount || !newPayment.paid_at) {
            alert("Compila ordine, importo e data.");
            return;
        }

        const parsedOrderId = Number(newPayment.order_id);
        const parsedAmount = Number(newPayment.amount);

        if (Number.isNaN(parsedOrderId) || parsedOrderId <= 0) {
            alert("Seleziona un ordine valido.");
            return;
        }

        if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
            alert("Inserisci un importo valido.");
            return;
        }

        setSaving(true);

        try {
            const { data: existingPaid, error: existingPaidError } = await supabase
                .from("payments")
                .select("id")
                .eq("order_id", parsedOrderId)
                .eq("payment_status", "paid")
                .maybeSingle();

            if (existingPaidError) {
                console.error("Errore controllo pagamento esistente:", existingPaidError.message, existingPaidError);
                alert(existingPaidError.message || "Errore durante il controllo del pagamento.");
                return;
            }

            if (existingPaid) {
                alert("Esiste già una fattura pagata per questo ordine.");
                await fetchOrdersOptions();
                return;
            }

            const paidAtIso = new Date(`${newPayment.paid_at}T12:00:00`).toISOString();

            const { error: paymentError } = await supabase.from("payments").insert({
                order_id: parsedOrderId,
                amount: parsedAmount,
                payment_status: "paid",
                payment_method: newPayment.payment_method,
                paid_at: paidAtIso,
            });

            if (paymentError) {
                console.error("Errore creazione pagamento:", paymentError.message, paymentError);
                alert(paymentError.message || "Errore durante il salvataggio.");
                return;
            }

            const { error: orderUpdateError } = await supabase
                .from("orders")
                .update({
                    status: "completed",
                    final_price: parsedAmount,
                })
                .eq("id", parsedOrderId);

            if (orderUpdateError) {
                console.error("Errore aggiornamento ordine:", orderUpdateError.message, orderUpdateError);
                alert(orderUpdateError.message || "Pagamento salvato ma errore aggiornando l'ordine.");
                return;
            }

            setShowAddModal(false);
            resetNewPayment();
            await fetchPayments();
            await fetchOrdersOptions();
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <h1 className="text-2xl font-bold mb-6">Contabilità / Fatture</h1>

            <div className="bg-white border rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-4">
                <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value as FilterType)}
                    className="border p-2 rounded"
                >
                    <option value="today">Oggi</option>
                    <option value="month">Questo mese</option>
                    <option value="3months">Ultimi 3 mesi</option>
                    <option value="year">Quest&apos;anno</option>
                </select>

                <div className="font-semibold">
                    Ricavi totali: €{totalRevenue.toFixed(2)}
                </div>

                <button
                    onClick={() => setShowAddModal(true)}
                    className="ml-auto bg-blue-600 text-white px-4 py-2 rounded"
                >
                    + Aggiungi fattura
                </button>
            </div>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">
                <table className="min-w-full table-fixed text-sm">
                    <thead className="bg-gray-50 border-b">
                    <tr className="text-left">
                        <th className="p-4 w-[22%]">Cliente</th>
                        <th className="p-4 w-[24%]">Barca</th>
                        <th className="p-4 w-[20%]">Servizio</th>
                        <th className="p-4 w-[12%]">Importo</th>
                        <th className="p-4 w-[12%]">Data</th>
                        <th className="p-4 text-center w-[10%]">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={6} className="p-4 text-center text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : filtered.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="p-4 text-center text-gray-500">
                                Nessuna fattura trovata
                            </td>
                        </tr>
                    ) : (
                        filtered.map((i) => (
                            <tr key={i.id} className="border-b hover:bg-gray-50">
                                <td className="p-4 w-[22%] align-top">
                                    {getCustomerName(i)}
                                </td>

                                <td className="p-4 w-[24%] align-top">
                                    {i.boat_type || "-"}
                                </td>

                                <td className="p-4 w-[20%] align-top">
                                    {i.service_title || "-"}
                                </td>

                                <td className="p-4 w-[12%] align-top">
                                    €{i.amount.toFixed(2)}
                                </td>

                                <td className="p-4 w-[12%] align-top">
                                    {formatDate(i.paid_at ?? i.created_at)}
                                </td>

                                <td className="p-4 w-[10%] text-center align-middle">
                                    <button
                                        onClick={() => void removeInvoice(i.id)}
                                        className="text-red-600 hover:underline"
                                    >
                                        Elimina
                                    </button>
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>

            {showAddModal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-lg w-[420px]">
                        <h2 className="text-lg font-bold mb-4">Aggiungi fattura</h2>

                        <select
                            value={newPayment.order_id}
                            onChange={(e) => {
                                const selectedId = e.target.value;
                                const selectedOrder = ordersOptions.find(
                                    (order) => String(order.id) === selectedId
                                );

                                setNewPayment((prev) => ({
                                    ...prev,
                                    order_id: selectedId,
                                    amount:
                                        selectedOrder?.final_price !== null &&
                                        selectedOrder?.final_price !== undefined
                                            ? String(selectedOrder.final_price)
                                            : prev.amount,
                                }));
                            }}
                            className="border w-full p-2 rounded mb-3"
                        >
                            <option value="">Seleziona ordine</option>
                            {ordersOptions.map((order) => (
                                <option key={order.id} value={order.id}>
                                    {`${getCustomerName(order)} — ${order.service_title || "-"} — ${order.boat_type || "-"}`}
                                </option>
                            ))}
                        </select>

                        <input
                            placeholder="Importo (€)"
                            value={newPayment.amount}
                            onChange={(e) =>
                                setNewPayment((prev) => ({
                                    ...prev,
                                    amount: e.target.value,
                                }))
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            type="date"
                            value={newPayment.paid_at}
                            onChange={(e) =>
                                setNewPayment((prev) => ({
                                    ...prev,
                                    paid_at: e.target.value,
                                }))
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <select
                            value={newPayment.payment_method}
                            onChange={(e) =>
                                setNewPayment((prev) => ({
                                    ...prev,
                                    payment_method: e.target.value as NewPaymentForm["payment_method"],
                                }))
                            }
                            className="border w-full p-2 rounded mb-4"
                        >
                            <option value="cash">Contanti</option>
                            <option value="card">Carta</option>
                            <option value="transfer">Bonifico</option>
                            <option value="online">Online</option>
                        </select>

                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetNewPayment();
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void createInvoice()}
                                disabled={saving}
                                className="bg-blue-600 text-white px-4 py-1 rounded disabled:opacity-50"
                            >
                                {saving ? "Salvataggio..." : "Salva"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}