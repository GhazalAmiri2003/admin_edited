"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type CustomerOption = {
    id: number;
    first_name: string;
    last_name: string;
};

type BoatRow = {
    id: number;
    customer_id: number;
    boat_type: string | null;
    boat_length: number | null;
    boat_motor: string | null;
    storage_location: string | null;
    customer_name: string;
};

type NewBoatForm = {
    customer_id: string;
    boat_type: string;
    boat_length: string;
    boat_motor: string;
    storage_location: string;
};

export default function BoatsPage() {
    const [boats, setBoats] = useState<BoatRow[]>([]);
    const [customers, setCustomers] = useState<CustomerOption[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [savingBoat, setSavingBoat] = useState(false);

    const [showAddModal, setShowAddModal] = useState(false);
    const [selectedBoat, setSelectedBoat] = useState<BoatRow | null>(null);

    const [newBoat, setNewBoat] = useState<NewBoatForm>({
        customer_id: "",
        boat_type: "",
        boat_length: "",
        boat_motor: "",
        storage_location: "",
    });

    const resetNewBoat = () => {
        setNewBoat({
            customer_id: "",
            boat_type: "",
            boat_length: "",
            boat_motor: "",
            storage_location: "",
        });
    };

    const fullCustomerName = (c: Pick<CustomerOption, "first_name" | "last_name">) =>
        `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() || "Cliente";

    const fetchCustomers = async () => {
        const { data, error } = await supabase
            .from("customers")
            .select("id, first_name, last_name")
            .order("id", { ascending: false });

        if (error) {
            console.error("Errore caricamento clienti:", error.message, error);
            setCustomers([]);
            return;
        }

        setCustomers((data ?? []) as CustomerOption[]);
    };

    const fetchBoats = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from("boats")
            .select(`
                id,
                customer_id,
                boat_type,
                boat_length,
                boat_motor,
                storage_location,
                customers (
                    id,
                    first_name,
                    last_name
                )
            `)
            .order("id", { ascending: false });

        if (error) {
            console.error("Errore caricamento barche:", error.message, error);
            setBoats([]);
            setLoading(false);
            return;
        }

        const rows: BoatRow[] = (data ?? []).map((item: any) => {
            const customer = Array.isArray(item.customers)
                ? item.customers[0]
                : item.customers;

            return {
                id: item.id,
                customer_id: item.customer_id,
                boat_type: item.boat_type ?? null,
                boat_length:
                    item.boat_length !== null && item.boat_length !== undefined
                        ? Number(item.boat_length)
                        : null,
                boat_motor: item.boat_motor ?? null,
                storage_location: item.storage_location ?? null,
                customer_name: customer
                    ? `${customer.first_name ?? ""} ${customer.last_name ?? ""}`.trim()
                    : "-",
            };
        });

        setBoats(rows);
        setLoading(false);
    };

    useEffect(() => {
        void (async () => {
            await fetchCustomers();
            await fetchBoats();
        })();
    }, []);

    const addBoat = async () => {
        if (!newBoat.customer_id.trim() || !newBoat.boat_type.trim()) {
            alert("Seleziona il proprietario e compila il tipo barca.");
            return;
        }

        const parsedCustomerId = Number(newBoat.customer_id);

        if (Number.isNaN(parsedCustomerId) || parsedCustomerId <= 0) {
            alert("Seleziona un proprietario valido.");
            return;
        }

        const boatLength =
            newBoat.boat_length.trim() === "" ? null : Number(newBoat.boat_length);

        if (boatLength !== null && Number.isNaN(boatLength)) {
            alert("La lunghezza deve essere un numero valido.");
            return;
        }

        try {
            setSavingBoat(true);

            const { error } = await supabase.from("boats").insert({
                customer_id: parsedCustomerId,
                boat_type: newBoat.boat_type.trim(),
                boat_length: boatLength,
                boat_motor: newBoat.boat_motor.trim() || null,
                storage_location: newBoat.storage_location.trim() || null,
            });

            if (error) {
                console.error("Errore creazione barca:", error.message, error);
                alert(error.message || "Errore nella creazione della barca.");
                return;
            }

            setShowAddModal(false);
            resetNewBoat();
            await fetchBoats();
        } finally {
            setSavingBoat(false);
        }
    };

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();

        if (!q) return boats;

        return boats.filter((b) => {
            const type = (b.boat_type || "").toLowerCase();
            const owner = (b.customer_name || "").toLowerCase();
            const motor = (b.boat_motor || "").toLowerCase();
            const storage = (b.storage_location || "").toLowerCase();

            return (
                type.includes(q) ||
                owner.includes(q) ||
                motor.includes(q) ||
                storage.includes(q)
            );
        });
    }, [boats, search]);

    return (
        <div className="w-full">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">Barche</h1>

                <button
                    onClick={() => setShowAddModal(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                    + Aggiungi barca
                </button>
            </div>

            <div className="bg-white border rounded-lg p-4 mb-6">
                <input
                    placeholder="Cerca barca o proprietario..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border p-2 rounded w-80"
                />
            </div>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">
                <table className="min-w-full table-fixed text-sm">
                    <thead className="bg-gray-50 border-b">
                    <tr className="text-left">
                        <th className="px-6 py-3 w-[32%]">Barca</th>
                        <th className="px-6 py-3 w-[28%]">Proprietario</th>
                        <th className="px-6 py-3 w-[22%]">Tipo</th>
                        <th className="px-6 py-3 text-center w-[18%]">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : filtered.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                                Nessuna barca trovata
                            </td>
                        </tr>
                    ) : (
                        filtered.map((boat) => (
                            <tr key={boat.id} className="border-b hover:bg-gray-50">
                                <td className="px-6 py-4 font-medium align-top">
                                    {boat.boat_type || "-"}
                                </td>

                                <td className="px-6 py-4 align-top">
                                    {boat.customer_name || "-"}
                                </td>

                                <td className="px-6 py-4 align-top">
                                    {boat.boat_type || "-"}
                                </td>

                                <td className="px-6 py-4 text-center align-middle">
                                    <div className="flex items-center justify-center gap-3 whitespace-nowrap">
                                        <button
                                            onClick={() => setSelectedBoat(boat)}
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
                    className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4"
                    onClick={() => {
                        setShowAddModal(false);
                        resetNewBoat();
                    }}
                >
                    <div
                        className="bg-white rounded-lg w-full max-w-[500px] max-h-[80vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-6 border-b">
                            <h2 className="text-lg font-bold">Aggiungi barca</h2>
                        </div>

                        <div className="p-6 overflow-y-auto flex flex-col gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Proprietario
                                </label>
                                <select
                                    value={newBoat.customer_id}
                                    onChange={(e) =>
                                        setNewBoat({ ...newBoat, customer_id: e.target.value })
                                    }
                                    className="border p-3 rounded w-full bg-white"
                                >
                                    <option value="">Seleziona un cliente</option>
                                    {customers.map((customer) => (
                                        <option key={customer.id} value={customer.id}>
                                            {fullCustomerName(customer)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Tipo barca
                                </label>
                                <input
                                    value={newBoat.boat_type}
                                    onChange={(e) =>
                                        setNewBoat({ ...newBoat, boat_type: e.target.value })
                                    }
                                    className="border p-3 rounded w-full"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Lunghezza
                                </label>
                                <input
                                    value={newBoat.boat_length}
                                    onChange={(e) =>
                                        setNewBoat({ ...newBoat, boat_length: e.target.value })
                                    }
                                    className="border p-3 rounded w-full"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Motore
                                </label>
                                <input
                                    value={newBoat.boat_motor}
                                    onChange={(e) =>
                                        setNewBoat({ ...newBoat, boat_motor: e.target.value })
                                    }
                                    className="border p-3 rounded w-full"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Posto barca / Deposito
                                </label>
                                <input
                                    value={newBoat.storage_location}
                                    onChange={(e) =>
                                        setNewBoat({ ...newBoat, storage_location: e.target.value })
                                    }
                                    className="border p-3 rounded w-full"
                                />
                            </div>
                        </div>

                        <div className="p-6 border-t flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetNewBoat();
                                }}
                                className="border px-3 py-2 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void addBoat()}
                                disabled={savingBoat}
                                className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-60"
                            >
                                {savingBoat ? "Salvataggio..." : "Salva"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {selectedBoat && (
                <div
                    className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4"
                    onClick={() => setSelectedBoat(null)}
                >
                    <div
                        className="bg-white p-6 rounded-lg w-full max-w-[500px]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 className="text-xl font-bold mb-5">Dettagli barca</h2>

                        <div className="space-y-4 text-sm">
                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-1">
                                    Proprietario
                                </div>
                                <div className="text-gray-900">{selectedBoat.customer_name || "-"}</div>
                            </div>

                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-1">
                                    Tipo barca
                                </div>
                                <div className="text-gray-900">{selectedBoat.boat_type || "-"}</div>
                            </div>

                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-1">
                                    Lunghezza
                                </div>
                                <div className="text-gray-900">{selectedBoat.boat_length ?? "-"}</div>
                            </div>

                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-1">
                                    Motore
                                </div>
                                <div className="text-gray-900">{selectedBoat.boat_motor || "-"}</div>
                            </div>

                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-1">
                                    Posto barca / Deposito
                                </div>
                                <div className="text-gray-900">
                                    {selectedBoat.storage_location || "-"}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end mt-6">
                            <button
                                onClick={() => setSelectedBoat(null)}
                                className="bg-blue-600 text-white px-4 py-2 rounded"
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