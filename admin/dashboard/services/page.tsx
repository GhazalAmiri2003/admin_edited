"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Service = {
    id: number;
    title: string;
    duration_minutes: number;
    price_min: number | null;
    price_max: number | null;
};

type ServiceForm = {
    title: string;
    duration_minutes: string;
    price_min: string;
    price_max: string;
};

export default function ServicesPage() {
    const [services, setServices] = useState<Service[]>([]);
    const [loading, setLoading] = useState(true);

    const [showAddModal, setShowAddModal] = useState(false);
    const [editingService, setEditingService] = useState<Service | null>(null);

    const [newService, setNewService] = useState<ServiceForm>({
        title: "",
        duration_minutes: "",
        price_min: "",
        price_max: "",
    });

    const fetchServices = async (): Promise<void> => {
        try {
            setLoading(true);

            const { data, error } = await supabase
                .from("services")
                .select("id, title, duration_minutes, price_min, price_max")
                .order("id", { ascending: false });

            if (error) {
                console.error("Errore nel caricamento servizi:", error);
                setServices([]);
                return;
            }

            const rows: Service[] = (data ?? []).map((item: any) => ({
                id: item.id,
                title: item.title ?? "",
                duration_minutes:
                    item.duration_minutes !== null && item.duration_minutes !== undefined
                        ? Number(item.duration_minutes)
                        : 0,
                price_min:
                    item.price_min !== null && item.price_min !== undefined
                        ? Number(item.price_min)
                        : null,
                price_max:
                    item.price_max !== null && item.price_max !== undefined
                        ? Number(item.price_max)
                        : null,
            }));

            setServices(rows);
        } catch (err) {
            console.error("Errore imprevisto:", err);
            setServices([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void fetchServices();
    }, []);

    const resetNewService = () => {
        setNewService({
            title: "",
            duration_minutes: "",
            price_min: "",
            price_max: "",
        });
    };

    const formatDuration = (minutes: number) => {
        if (!minutes || minutes <= 0) return "-";

        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;

        if (hours > 0 && mins > 0) {
            return `${hours} h ${mins} min`;
        }

        if (hours > 0) {
            return hours === 1 ? "1 ora" : `${hours} ore`;
        }

        return `${mins} min`;
    };

    const formatPriceRange = (min: number | null, max: number | null) => {
        if (min == null && max == null) return "-";
        if (min != null && max != null) return `${min} - ${max}`;
        if (min != null) return `${min}`;
        return `${max}`;
    };

    const addService = async (): Promise<void> => {
        if (!newService.title.trim() || !newService.duration_minutes.trim()) {
            alert("Compila servizio e durata.");
            return;
        }

        const duration = Number(newService.duration_minutes);
        const priceMin =
            newService.price_min.trim() === "" ? null : Number(newService.price_min);
        const priceMax =
            newService.price_max.trim() === "" ? null : Number(newService.price_max);

        if (Number.isNaN(duration) || duration <= 0) {
            alert("La durata deve essere un numero valido.");
            return;
        }

        if (priceMin !== null && Number.isNaN(priceMin)) {
            alert("Prezzo minimo non valido.");
            return;
        }

        if (priceMax !== null && Number.isNaN(priceMax)) {
            alert("Prezzo massimo non valido.");
            return;
        }

        const { error } = await supabase.from("services").insert({
            title: newService.title.trim(),
            duration_minutes: duration,
            price_min: priceMin,
            price_max: priceMax,
        });

        if (error) {
            console.error("Errore creazione servizio:", error);
            alert("Errore nella creazione del servizio.");
            return;
        }

        resetNewService();
        setShowAddModal(false);
        await fetchServices();
    };

    const updateService = async (): Promise<void> => {
        if (!editingService) return;

        if (!editingService.title.trim() || !editingService.duration_minutes) {
            alert("Compila servizio e durata.");
            return;
        }

        const { error } = await supabase
            .from("services")
            .update({
                title: editingService.title.trim(),
                duration_minutes: Number(editingService.duration_minutes),
                price_min:
                    editingService.price_min !== null &&
                    editingService.price_min !== undefined
                        ? Number(editingService.price_min)
                        : null,
                price_max:
                    editingService.price_max !== null &&
                    editingService.price_max !== undefined
                        ? Number(editingService.price_max)
                        : null,
            })
            .eq("id", editingService.id);

        if (error) {
            console.error("Errore aggiornamento servizio:", error);
            alert("Errore durante l'aggiornamento del servizio.");
            return;
        }

        setEditingService(null);
        await fetchServices();
    };

    const deleteService = async (id: number): Promise<void> => {
        const ok = window.confirm("Vuoi eliminare questo servizio?");
        if (!ok) return;

        const { error } = await supabase.from("services").delete().eq("id", id);

        if (error) {
            console.error("Errore eliminazione servizio:", error);
            alert("Errore durante l'eliminazione del servizio.");
            return;
        }

        await fetchServices();
    };

    return (
        <div className="w-full">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">Servizi</h1>

                <button
                    onClick={() => setShowAddModal(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                    + Aggiungi servizio
                </button>
            </div>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                    <tr className="text-left">
                        <th className="px-6 py-3">Servizio</th>
                        <th className="px-6 py-3">Durata</th>
                        <th className="px-6 py-3">Prezzo</th>
                        <th className="px-6 py-3 text-center">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : services.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                                Nessun servizio trovato
                            </td>
                        </tr>
                    ) : (
                        services.map((service) => (
                            <tr key={service.id} className="border-b hover:bg-gray-50">
                                <td className="px-6 py-4">{service.title}</td>

                                <td className="px-6 py-4">
                                    {formatDuration(service.duration_minutes)}
                                </td>

                                <td className="px-6 py-4">
                                    {formatPriceRange(service.price_min, service.price_max)}
                                </td>

                                <td className="px-6 py-4 text-center space-x-3">
                                    <button
                                        onClick={() => setEditingService(service)}
                                        className="text-blue-600 hover:underline"
                                    >
                                        Modifica
                                    </button>

                                    <button
                                        onClick={() => void deleteService(service.id)}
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
                    <div className="bg-white p-6 rounded-lg w-[400px]">
                        <h2 className="text-lg font-bold mb-4">Aggiungi servizio</h2>

                        <input
                            placeholder="Nome servizio"
                            value={newService.title}
                            onChange={(e) =>
                                setNewService({ ...newService, title: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            placeholder="Durata in minuti"
                            value={newService.duration_minutes}
                            onChange={(e) =>
                                setNewService({
                                    ...newService,
                                    duration_minutes: e.target.value,
                                })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            placeholder="Prezzo minimo"
                            value={newService.price_min}
                            onChange={(e) =>
                                setNewService({ ...newService, price_min: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            placeholder="Prezzo massimo"
                            value={newService.price_max}
                            onChange={(e) =>
                                setNewService({ ...newService, price_max: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-4"
                        />

                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetNewService();
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void addService()}
                                className="bg-blue-600 text-white px-4 py-1 rounded"
                            >
                                Salva
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {editingService && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
                    <div className="bg-white p-6 rounded-lg w-[400px]">
                        <h2 className="text-lg font-bold mb-4">Modifica servizio</h2>

                        <input
                            value={editingService.title}
                            onChange={(e) =>
                                setEditingService({
                                    ...editingService,
                                    title: e.target.value,
                                })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            value={String(editingService.duration_minutes ?? "")}
                            onChange={(e) =>
                                setEditingService({
                                    ...editingService,
                                    duration_minutes: Number(e.target.value) || 0,
                                })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            value={
                                editingService.price_min !== null &&
                                editingService.price_min !== undefined
                                    ? String(editingService.price_min)
                                    : ""
                            }
                            onChange={(e) =>
                                setEditingService({
                                    ...editingService,
                                    price_min:
                                        e.target.value.trim() === ""
                                            ? null
                                            : Number(e.target.value),
                                })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            value={
                                editingService.price_max !== null &&
                                editingService.price_max !== undefined
                                    ? String(editingService.price_max)
                                    : ""
                            }
                            onChange={(e) =>
                                setEditingService({
                                    ...editingService,
                                    price_max:
                                        e.target.value.trim() === ""
                                            ? null
                                            : Number(e.target.value),
                                })
                            }
                            className="border w-full p-2 rounded mb-4"
                        />

                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => setEditingService(null)}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void updateService()}
                                className="bg-blue-600 text-white px-4 py-1 rounded"
                            >
                                Salva
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}