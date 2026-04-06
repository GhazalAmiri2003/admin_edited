"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Boat = {
    id: number;
    boat_type: string | null;
    boat_length: number | null;
    boat_motor: string | null;
    storage_location: string | null;
};

type Booking = {
    id: number;
    reservation_start: string;
    status: string;
    services: {
        title: string | null;
    } | null;
};

type CustomerRow = {
    id: number;
    user_id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
    boats: Boat[];
    bookings: Booking[];
};

type CustomerQueryRow = {
    id: number;
    user_id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
    boats:
        | {
        id: number;
        boat_type: string | null;
        boat_length: number | string | null;
        boat_motor: string | null;
        storage_location: string | null;
    }[]
        | null;
    bookings:
        | {
        id: number;
        reservation_start: string | null;
        status: string | null;
        services:
            | {
            title: string | null;
        }
            | {
            title: string | null;
        }[]
            | null;
    }[]
        | null;
};

type AddCustomerForm = {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
};

function getSingle<T>(value: T | T[] | null | undefined): T | null {
    if (!value) return null;
    return Array.isArray(value) ? value[0] ?? null : value;
}

export default function CustomersPage() {
    const [customers, setCustomers] = useState<CustomerRow[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<CustomerRow | null>(null);
    const [boatsModal, setBoatsModal] = useState<Boat[] | null>(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [newCustomer, setNewCustomer] = useState<AddCustomerForm>({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        password: "",
    });

    const fullName = (c: Pick<CustomerRow, "first_name" | "last_name">) =>
        `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim();

    const resetForm = () => {
        setNewCustomer({
            first_name: "",
            last_name: "",
            email: "",
            phone: "",
            password: "",
        });
    };

    const fetchCustomers = async (): Promise<void> => {
        try {
            setLoading(true);

            const { data, error } = await supabase
                .from("customers")
                .select(`
                    id,
                    user_id,
                    first_name,
                    last_name,
                    email,
                    phone,
                    boats (
                        id,
                        boat_type,
                        boat_length,
                        boat_motor,
                        storage_location
                    ),
                    bookings (
                        id,
                        reservation_start,
                        status,
                        services (
                            title
                        )
                    )
                `)
                .order("id", { ascending: false });

            if (error) {
                console.error("Errore nel caricamento clienti:", error);
                setCustomers([]);
                return;
            }

            const rows: CustomerRow[] = ((data ?? []) as CustomerQueryRow[]).map((item) => ({
                id: item.id,
                user_id: item.user_id,
                first_name: item.first_name ?? "",
                last_name: item.last_name ?? "",
                email: item.email ?? null,
                phone: item.phone ?? null,
                boats: Array.isArray(item.boats)
                    ? item.boats.map((b) => ({
                        id: b.id,
                        boat_type: b.boat_type ?? null,
                        boat_length:
                            b.boat_length !== null && b.boat_length !== undefined
                                ? Number(b.boat_length)
                                : null,
                        boat_motor: b.boat_motor ?? null,
                        storage_location: b.storage_location ?? null,
                    }))
                    : [],
                bookings: Array.isArray(item.bookings)
                    ? item.bookings.map((bk) => ({
                        id: bk.id,
                        reservation_start: bk.reservation_start ?? "",
                        status: bk.status ?? "",
                        services: getSingle(bk.services)
                            ? { title: getSingle(bk.services)?.title ?? null }
                            : null,
                    }))
                    : [],
            }));

            setCustomers(rows);
        } catch (err) {
            console.error("Errore imprevisto:", err);
            setCustomers([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void fetchCustomers();
    }, []);

    const addCustomer = async (): Promise<void> => {
        if (
            !newCustomer.first_name.trim() ||
            !newCustomer.last_name.trim() ||
            !newCustomer.email.trim() ||
            !newCustomer.password.trim()
        ) {
            alert("Compila nome, cognome, email e password.");
            return;
        }

        try {
            setSubmitting(true);

            const response = await fetch("/api/admin/customers", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    first_name: newCustomer.first_name.trim(),
                    last_name: newCustomer.last_name.trim(),
                    email: newCustomer.email.trim().toLowerCase(),
                    phone: newCustomer.phone.trim() || null,
                    password: newCustomer.password.trim(),
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                alert(result?.error || "Errore nella creazione del cliente.");
                return;
            }

            setShowAddModal(false);
            resetForm();
            await fetchCustomers();
        } catch (err) {
            console.error("Errore imprevisto addCustomer:", err);
            alert("Si è verificato un errore imprevisto.");
        } finally {
            setSubmitting(false);
        }
    };

    const selectedBookings = useMemo(() => {
        return selectedCustomer?.bookings ?? [];
    }, [selectedCustomer]);

    const filteredCustomers = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();

        if (!q) return customers;

        return customers.filter((c) => {
            const name = fullName(c).toLowerCase();
            const email = (c.email || "").toLowerCase();
            const phone = (c.phone || "").toLowerCase();

            return name.includes(q) || email.includes(q) || phone.includes(q);
        });
    }, [customers, searchTerm]);

    return (
        <div className="w-full px-6 py-6">
            <div className="mb-6 flex items-center justify-between gap-4">
                <h1 className="text-2xl font-bold whitespace-nowrap">Clienti</h1>

                <div className="flex w-full max-w-2xl items-center justify-end gap-3">
                    <div className="relative w-full max-w-md">
                        <input
                            type="text"
                            placeholder="Cerca cliente per nome, email o telefono..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-4 pr-11 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />

                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                className="h-5 w-5"
                            >
                                <circle cx="11" cy="11" r="7" />
                                <path d="M20 20l-3.5-3.5" />
                            </svg>
                        </span>
                    </div>

                    <button
                        onClick={() => setShowAddModal(true)}
                        className="whitespace-nowrap rounded-md bg-blue-600 px-4 py-3 text-white transition hover:bg-blue-700"
                    >
                        + Aggiungi cliente
                    </button>
                </div>
            </div>

            <div className="bg-white border rounded-lg shadow overflow-hidden">
                <table className="min-w-full text-sm border-collapse">
                    <thead className="bg-gray-50 border-b">
                    <tr className="text-left">
                        <th className="px-6 py-4">Nome</th>
                        <th className="px-6 py-4">Telefono</th>
                        <th className="px-6 py-4">Barche</th>
                        <th className="px-6 py-4 text-center">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : filteredCustomers.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-8 text-center text-gray-500">
                                Nessun cliente trovato
                            </td>
                        </tr>
                    ) : (
                        filteredCustomers.map((c) => (
                            <tr key={c.id} className="border-b hover:bg-gray-50">
                                <td className="px-6 py-4 font-medium">{fullName(c) || "-"}</td>

                                <td className="px-6 py-4">{c.phone || "-"}</td>

                                <td className="px-6 py-4">
                                    <button
                                        onClick={() => setBoatsModal(c.boats)}
                                        className="bg-blue-100 text-blue-700 px-3 py-1 rounded text-xs hover:bg-blue-200 transition"
                                    >
                                        {c.boats.length} Barche
                                    </button>
                                </td>

                                <td className="px-6 py-4 text-center">
                                    <div className="flex items-center justify-center gap-4">
                                        <button
                                            onClick={() => setSelectedCustomer(c)}
                                            className="text-blue-600 hover:underline"
                                        >
                                            Visualizza
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>

            {showAddModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
                    onClick={() => {
                        setShowAddModal(false);
                        resetForm();
                    }}
                >
                    <div
                        className="bg-white rounded-xl w-full max-w-[460px] shadow-xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b">
                            <h2 className="text-lg font-semibold">Aggiungi cliente</h2>
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetForm();
                                }}
                                className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition flex items-center justify-center"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 space-y-3">
                            <input
                                placeholder="Nome"
                                className="w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-200"
                                value={newCustomer.first_name}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, first_name: e.target.value })
                                }
                            />

                            <input
                                placeholder="Cognome"
                                className="w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-200"
                                value={newCustomer.last_name}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, last_name: e.target.value })
                                }
                            />

                            <input
                                placeholder="Email"
                                type="email"
                                className="w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-200"
                                value={newCustomer.email}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, email: e.target.value })
                                }
                            />

                            <input
                                placeholder="Telefono"
                                className="w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-200"
                                value={newCustomer.phone}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, phone: e.target.value })
                                }
                            />

                            <input
                                placeholder="Password"
                                type="password"
                                className="w-full border p-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-200"
                                value={newCustomer.password}
                                onChange={(e) =>
                                    setNewCustomer({ ...newCustomer, password: e.target.value })
                                }
                            />
                        </div>

                        <div className="flex justify-end gap-2 px-5 py-4 border-t bg-gray-50">
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetForm();
                                }}
                                className="border px-4 py-2 rounded-lg hover:bg-white transition"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void addCustomer()}
                                disabled={submitting}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                            >
                                {submitting ? "Salvataggio..." : "Salva"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {boatsModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
                    onClick={() => setBoatsModal(null)}
                >
                    <div
                        className="bg-white rounded-xl w-full max-w-[500px] shadow-xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b">
                            <h2 className="text-lg font-semibold">Barche del cliente</h2>
                            <button
                                onClick={() => setBoatsModal(null)}
                                className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition flex items-center justify-center"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-3">
                            {boatsModal.length === 0 ? (
                                <p className="text-sm text-gray-500">Nessuna barca</p>
                            ) : (
                                boatsModal.map((b) => (
                                    <div key={b.id} className="border rounded-lg p-4 bg-gray-50">
                                        <div className="mb-3 font-semibold text-gray-900">
                                            {b.boat_type || "-"}
                                        </div>

                                        <div className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
                                            <span className="font-medium text-gray-700">Tipo barca</span>
                                            <span className="text-gray-600">{b.boat_type || "-"}</span>

                                            <span className="font-medium text-gray-700">Lunghezza</span>
                                            <span className="text-gray-600">{b.boat_length ?? "-"}</span>

                                            <span className="font-medium text-gray-700">Motore</span>
                                            <span className="text-gray-600">{b.boat_motor || "-"}</span>

                                            <span className="font-medium text-gray-700">Deposito</span>
                                            <span className="text-gray-600">{b.storage_location || "-"}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="flex justify-end px-5 py-4 border-t bg-gray-50">
                            <button
                                onClick={() => setBoatsModal(null)}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
                            >
                                Chiudi
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedCustomer && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
                    onClick={() => setSelectedCustomer(null)}
                >
                    <div
                        className="bg-white rounded-xl w-full max-w-[560px] shadow-xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b">
                            <h2 className="text-lg font-semibold">Profilo cliente</h2>
                            <button
                                onClick={() => setSelectedCustomer(null)}
                                className="w-9 h-9 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition flex items-center justify-center"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 space-y-5">
                            <div className="border rounded-lg p-4 bg-gray-50">
                                <div className="grid grid-cols-[150px_1fr] gap-y-2 text-sm">
                                    <span className="font-medium text-gray-700">Nome completo</span>
                                    <span className="text-gray-600">{fullName(selectedCustomer) || "-"}</span>

                                    <span className="font-medium text-gray-700">Email</span>
                                    <span className="text-gray-600">{selectedCustomer.email || "-"}</span>

                                    <span className="font-medium text-gray-700">Telefono</span>
                                    <span className="text-gray-600">{selectedCustomer.phone || "-"}</span>
                                </div>
                            </div>

                            {selectedBookings.length > 0 && (
                                <div>
                                    <h3 className="font-semibold mb-3">Storico prenotazioni</h3>

                                    <div className="space-y-3">
                                        {selectedBookings.map((b) => (
                                            <div key={b.id} className="border rounded-lg p-4 bg-gray-50">
                                                <div className="font-medium text-gray-900">
                                                    {b.services?.title || "-"}
                                                </div>

                                                <div className="mt-3 grid grid-cols-[120px_1fr] gap-y-2 text-sm">
                                                    <span className="font-medium text-gray-700">Data</span>
                                                    <span className="text-gray-600">
                                                        {b.reservation_start
                                                            ? new Date(b.reservation_start).toLocaleDateString("it-IT")
                                                            : "-"}
                                                    </span>

                                                    <span className="font-medium text-gray-700">Stato</span>
                                                    <span className="text-gray-600">{b.status || "-"}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end px-5 py-4 border-t bg-gray-50">
                            <button
                                onClick={() => setSelectedCustomer(null)}
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
                            >
                                Chiudi
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}