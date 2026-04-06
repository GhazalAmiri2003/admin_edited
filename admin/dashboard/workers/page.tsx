"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type ServiceItem = {
    id: number;
    title: string;
};

type Worker = {
    id: number;
    name: string;
    phone: string;
    available: boolean;
    services: string[];
    serviceIds: number[];
};

type WorkerForm = {
    name: string;
    phone: string;
    services: string[];
    serviceIds: number[];
};

type EmployeeServiceRow = {
    service_id: number;
    services:
        | {
        id: number;
        title: string | null;
    }
        | {
        id: number;
        title: string | null;
    }[]
        | null;
};

type EmployeeRow = {
    id: number;
    name: string | null;
    phone: string | null;
    is_available: boolean | null;
    employee_services: EmployeeServiceRow[] | null;
};

function getSingle<T>(value: T | T[] | null | undefined): T | null {
    if (!value) return null;
    return Array.isArray(value) ? value[0] ?? null : value;
}

function getServiceColor(service: string) {
    if (service === "Lavaggio barca") return "bg-blue-500 text-white";
    if (service === "Varo / Alaggio") return "bg-purple-500 text-white";
    if (service === "Installazione accessori") return "bg-emerald-500 text-white";
    return "bg-gray-500 text-white";
}

export default function WorkersPage() {
    const [workersState, setWorkersState] = useState<Worker[]>([]);
    const [servicesList, setServicesList] = useState<ServiceItem[]>([]);
    const [loading, setLoading] = useState(true);

    const [showAddModal, setShowAddModal] = useState(false);
    const [editingWorker, setEditingWorker] = useState<Worker | null>(null);

    const [newWorker, setNewWorker] = useState<WorkerForm>({
        name: "",
        phone: "",
        services: [],
        serviceIds: [],
    });

    const resetNewWorker = () => {
        setNewWorker({
            name: "",
            phone: "",
            services: [],
            serviceIds: [],
        });
    };

    const fetchServices = async () => {
        const { data, error } = await supabase
            .from("services")
            .select("id, title")
            .order("id", { ascending: true });

        if (error) {
            console.error("Errore caricamento servizi:", error.message, error);
            setServicesList([]);
            return;
        }

        setServicesList(
            (data ?? []).map((s: any) => ({
                id: s.id,
                title: s.title ?? "",
            }))
        );
    };

    const fetchWorkers = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from("employees")
            .select(`
                id,
                name,
                phone,
                is_available,
                employee_services (
                    service_id,
                    services (
                        id,
                        title
                    )
                )
            `)
            .order("id", { ascending: false });

        if (error) {
            console.error("Errore caricamento operatori:", error.message, error);
            setWorkersState([]);
            setLoading(false);
            return;
        }

        const rows: Worker[] = ((data ?? []) as EmployeeRow[]).map((item) => {
            const links = Array.isArray(item.employee_services) ? item.employee_services : [];

            const serviceTitles = links
                .map((link) => getSingle(link.services)?.title ?? null)
                .filter(Boolean) as string[];

            const serviceIds = links
                .map((link) => link.service_id)
                .filter((v) => v !== null && v !== undefined);

            return {
                id: item.id,
                name: item.name ?? "",
                phone: item.phone ?? "",
                available: !!item.is_available,
                services: serviceTitles,
                serviceIds,
            };
        });

        setWorkersState(rows);
        setLoading(false);
    };

    useEffect(() => {
        void (async () => {
            await fetchServices();
            await fetchWorkers();
        })();
    }, []);

    const toggleAvailability = async (id: number) => {
        const worker = workersState.find((w) => w.id === id);
        if (!worker) return;

        const nextValue = !worker.available;

        const { error } = await supabase
            .from("employees")
            .update({ is_available: nextValue })
            .eq("id", id);

        if (error) {
            console.error("Errore aggiornamento disponibilità:", error.message, error);
            alert(error.message);
            return;
        }

        setWorkersState((prev) =>
            prev.map((w) => (w.id === id ? { ...w, available: nextValue } : w))
        );

        if (editingWorker?.id === id) {
            setEditingWorker({ ...editingWorker, available: nextValue });
        }
    };

    const syncWorkerServices = async (employeeId: number, serviceIds: number[]) => {
        const { error: deleteError } = await supabase
            .from("employee_services")
            .delete()
            .eq("employee_id", employeeId);

        if (deleteError) {
            throw deleteError;
        }

        if (serviceIds.length === 0) return;

        const payload = serviceIds.map((serviceId) => ({
            employee_id: employeeId,
            service_id: serviceId,
        }));

        const { error: insertError } = await supabase
            .from("employee_services")
            .insert(payload);

        if (insertError) {
            throw insertError;
        }
    };

    const addWorker = async () => {
        if (!newWorker.name.trim()) {
            alert("Compila almeno il nome dell'operatore.");
            return;
        }

        const { data: employee, error: employeeError } = await supabase
            .from("employees")
            .insert({
                name: newWorker.name.trim(),
                phone: newWorker.phone.trim() || null,
                is_available: true,
            })
            .select("id")
            .single();

        if (employeeError || !employee) {
            console.error("Errore creazione operatore:", employeeError?.message, employeeError);
            alert(employeeError?.message || "Errore nella creazione dell'operatore.");
            return;
        }

        try {
            await syncWorkerServices(employee.id, newWorker.serviceIds);
        } catch (e: any) {
            console.error("Errore salvataggio servizi operatore:", e?.message, e);
            alert(e?.message || "Errore nel salvataggio dei servizi.");
            return;
        }

        setShowAddModal(false);
        resetNewWorker();
        await fetchWorkers();
    };

    const updateWorker = async () => {
        if (!editingWorker) return;

        const { error } = await supabase
            .from("employees")
            .update({
                name: editingWorker.name.trim(),
                phone: editingWorker.phone.trim() || null,
                is_available: editingWorker.available,
            })
            .eq("id", editingWorker.id);

        if (error) {
            console.error("Errore aggiornamento operatore:", error.message, error);
            alert(error.message);
            return;
        }

        try {
            await syncWorkerServices(editingWorker.id, editingWorker.serviceIds);
        } catch (e: any) {
            console.error("Errore aggiornamento servizi operatore:", e?.message, e);
            alert(e?.message || "Errore aggiornamento servizi.");
            return;
        }

        setEditingWorker(null);
        await fetchWorkers();
    };

    const deleteWorker = async () => {
        if (!editingWorker) return;

        const ok = window.confirm("Vuoi eliminare questo operatore?");
        if (!ok) return;

        const { error } = await supabase
            .from("employees")
            .delete()
            .eq("id", editingWorker.id);

        if (error) {
            console.error("Errore eliminazione operatore:", error.message, error);
            alert(error.message);
            return;
        }

        setEditingWorker(null);
        await fetchWorkers();
    };

    function toggleService(
        service: ServiceItem,
        worker: { services: string[]; serviceIds: number[] },
        setWorker: React.Dispatch<React.SetStateAction<any>>
    ) {
        if (worker.serviceIds.includes(service.id)) {
            setWorker((prev: any) => ({
                ...prev,
                services: prev.services.filter((s: string) => s !== service.title),
                serviceIds: prev.serviceIds.filter((id: number) => id !== service.id),
            }));
        } else {
            setWorker((prev: any) => ({
                ...prev,
                services: [...prev.services, service.title],
                serviceIds: [...prev.serviceIds, service.id],
            }));
        }
    }

    return (
        <>
            <div className="w-full">
                <div className="flex items-center justify-between mb-6">
                    <h1 className="text-2xl font-bold">Operatori</h1>

                    <button
                        onClick={() => setShowAddModal(true)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                    >
                        + Aggiungi operatore
                    </button>
                </div>

                <div className="bg-white border rounded-lg shadow overflow-x-auto">
                    <table className="min-w-full table-fixed text-sm">
                        <thead className="bg-gray-50 border-b">
                        <tr className="text-left">
                            <th className="px-6 py-3 font-semibold w-[22%]">Nome</th>
                            <th className="px-6 py-3 font-semibold w-[18%]">Telefono</th>
                            <th className="px-6 py-3 font-semibold w-[34%]">Servizi</th>
                            <th className="px-6 py-3 font-semibold text-center w-[13%]">Disponibilità</th>
                            <th className="px-6 py-3 font-semibold text-center w-[13%]">Modifica</th>
                        </tr>
                        </thead>

                        <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                                    Caricamento...
                                </td>
                            </tr>
                        ) : workersState.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                                    Nessun operatore trovato
                                </td>
                            </tr>
                        ) : (
                            workersState.map((worker) => (
                                <tr key={worker.id} className="border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-medium align-top">
                                        {worker.name}
                                    </td>

                                    <td className="px-6 py-4 align-top">
                                        {worker.phone || "-"}
                                    </td>

                                    <td className="px-6 py-4 align-top">
                                        <div className="flex flex-wrap gap-2 max-w-full">
                                            {worker.services.map((service) => (
                                                <span
                                                    key={service}
                                                    className={`inline-flex max-w-full break-words px-3 py-1 rounded-md text-xs font-semibold ${getServiceColor(service)}`}
                                                >
                                                        {service}
                                                    </span>
                                            ))}
                                        </div>
                                    </td>

                                    <td className="px-6 py-4 text-center align-middle">
                                        <button
                                            onClick={() => void toggleAvailability(worker.id)}
                                            className={`w-12 h-6 flex items-center rounded-full p-1 mx-auto transition ${
                                                worker.available ? "bg-green-500" : "bg-gray-300"
                                            }`}
                                        >
                                            <div
                                                className={`bg-white w-4 h-4 rounded-full shadow transform transition ${
                                                    worker.available ? "translate-x-6" : ""
                                                }`}
                                            />
                                        </button>
                                    </td>

                                    <td className="px-6 py-4 text-center align-middle">
                                        <button
                                            onClick={() => setEditingWorker({ ...worker })}
                                            className="bg-slate-800 text-white px-3 py-1 rounded-md text-sm hover:bg-slate-900"
                                        >
                                            Modifica
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showAddModal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-96 shadow-lg">
                        <h2 className="text-lg font-bold mb-4">Aggiungi operatore</h2>

                        <input
                            placeholder="Nome"
                            value={newWorker.name}
                            onChange={(e) =>
                                setNewWorker({ ...newWorker, name: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            placeholder="Telefono"
                            value={newWorker.phone}
                            onChange={(e) =>
                                setNewWorker({ ...newWorker, phone: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <p className="text-sm font-medium mb-2">Servizi</p>

                        {servicesList.map((service) => (
                            <label key={service.id} className="flex items-center gap-2 mb-2">
                                <input
                                    type="checkbox"
                                    checked={newWorker.serviceIds.includes(service.id)}
                                    onChange={() => toggleService(service, newWorker, setNewWorker)}
                                />
                                {service.title}
                            </label>
                        ))}

                        <div className="flex justify-end gap-2 mt-4">
                            <button
                                onClick={() => {
                                    setShowAddModal(false);
                                    resetNewWorker();
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void addWorker()}
                                className="bg-blue-600 text-white px-4 py-1 rounded"
                            >
                                Salva
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {editingWorker && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-96 shadow-lg">
                        <h2 className="text-lg font-bold mb-4">Modifica operatore</h2>

                        <input
                            value={editingWorker.name}
                            onChange={(e) =>
                                setEditingWorker({ ...editingWorker, name: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <input
                            value={editingWorker.phone}
                            onChange={(e) =>
                                setEditingWorker({ ...editingWorker, phone: e.target.value })
                            }
                            className="border w-full p-2 rounded mb-3"
                        />

                        <p className="text-sm font-medium mb-2">Servizi</p>

                        {servicesList.map((service) => (
                            <label key={service.id} className="flex items-center gap-2 mb-2">
                                <input
                                    type="checkbox"
                                    checked={editingWorker.serviceIds.includes(service.id)}
                                    onChange={() =>
                                        toggleService(service, editingWorker, setEditingWorker)
                                    }
                                />
                                {service.title}
                            </label>
                        ))}

                        <div className="flex justify-between mt-4">
                            <button
                                onClick={() => void deleteWorker()}
                                className="bg-red-600 text-white px-3 py-1 rounded"
                            >
                                Elimina
                            </button>

                            <div className="flex gap-2">
                                <button
                                    onClick={() => setEditingWorker(null)}
                                    className="border px-3 py-1 rounded"
                                >
                                    Annulla
                                </button>

                                <button
                                    onClick={() => void updateWorker()}
                                    className="bg-blue-600 text-white px-4 py-1 rounded"
                                >
                                    Salva
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}