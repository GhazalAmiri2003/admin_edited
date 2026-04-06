"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type BookingRow = {
    id: number;
    customer_id: number;
    boat_id: number;
    service_id: number;
    customer_description: string | null;
    reservation_start: string;
    reservation_end: string;

    customer_first_name: string;
    customer_last_name: string;

    boat_type: string | null;
    boat_length: number | null;
    boat_motor: string | null;
    boat_storage_location: string | null;

    service_title: string | null;
    service_duration_minutes: number | null;
};

type EmployeeOption = {
    id: number;
    name: string;
};

type BusyOrderRow = {
    id: number;
    employee_id: number | null;
    reservation_start: string;
    reservation_end: string;
    status: string | null;
};

function getServiceColor(service: string) {
    if (service === "Lavaggio barca") return "bg-blue-500 text-white";
    if (service === "Varo / Alaggio") return "bg-purple-500 text-white";
    if (service === "Installazione accessori") return "bg-emerald-500 text-white";
    return "bg-gray-500 text-white";
}

function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("it-IT");
}

function formatTime(dateString: string) {
    return new Date(dateString).toLocaleTimeString("it-IT", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function rangesOverlap(
    startA: string,
    endA: string,
    startB: string,
    endB: string
): boolean {
    const aStart = new Date(startA).getTime();
    const aEnd = new Date(endA).getTime();
    const bStart = new Date(startB).getTime();
    const bEnd = new Date(endB).getTime();

    return aStart < bEnd && bStart < aEnd;
}

export default function BookingsPage() {
    const [bookings, setBookings] = useState<BookingRow[]>([]);
    const [workers, setWorkers] = useState<EmployeeOption[]>([]);
    const [loading, setLoading] = useState(true);
    const [workersLoading, setWorkersLoading] = useState(false);
    const [assigning, setAssigning] = useState(false);

    const [showAssignModal, setShowAssignModal] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<BookingRow | null>(null);
    const [selectedWorker, setSelectedWorker] = useState("");
    const [finalPrice, setFinalPrice] = useState("");
    const [assignError, setAssignError] = useState("");

    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [detailsBooking, setDetailsBooking] = useState<BookingRow | null>(null);

    const fetchBookings = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from("bookings")
            .select(`
                id,
                customer_id,
                boat_id,
                service_id,
                customer_description,
                reservation_start,
                reservation_end,
                customers (
                    id,
                    first_name,
                    last_name
                ),
                boats (
                    id,
                    boat_type,
                    boat_length,
                    boat_motor,
                    storage_location
                ),
                services (
                    id,
                    title,
                    duration_minutes
                )
            `)
            .eq("status", "pending")
            .order("reservation_start", { ascending: true });

        if (error) {
            console.error("Errore caricamento prenotazioni:", error.message, error);
            setBookings([]);
            setLoading(false);
            return;
        }

        const rows: BookingRow[] = (data ?? []).map((item: any) => ({
            id: item.id,
            customer_id: item.customer_id,
            boat_id: item.boat_id,
            service_id: item.service_id,
            customer_description: item.customer_description ?? null,
            reservation_start: item.reservation_start,
            reservation_end: item.reservation_end,

            customer_first_name: item.customers?.first_name ?? "",
            customer_last_name: item.customers?.last_name ?? "",

            boat_type: item.boats?.boat_type ?? null,
            boat_length:
                item.boats?.boat_length !== null && item.boats?.boat_length !== undefined
                    ? Number(item.boats.boat_length)
                    : null,
            boat_motor: item.boats?.boat_motor ?? null,
            boat_storage_location: item.boats?.storage_location ?? null,

            service_title: item.services?.title ?? null,
            service_duration_minutes:
                item.services?.duration_minutes !== null &&
                item.services?.duration_minutes !== undefined
                    ? Number(item.services.duration_minutes)
                    : null,
        }));

        setBookings(rows);
        setLoading(false);
    };

    const fetchEligibleWorkers = async (booking: BookingRow) => {
        setWorkersLoading(true);
        setAssignError("");

        const [employeeServicesRes, busyOrdersRes] = await Promise.all([
            supabase
                .from("employee_services")
                .select(`
                    employee_id,
                    employees (
                        id,
                        name,
                        is_available
                    )
                `)
                .eq("service_id", booking.service_id),

            supabase
                .from("orders")
                .select("id, employee_id, reservation_start, reservation_end, status")
                .in("status", ["confirmed", "in_progress"])
        ]);

        if (employeeServicesRes.error) {
            console.error("Errore caricamento operatori:", employeeServicesRes.error);
            setWorkers([]);
            setWorkersLoading(false);
            return;
        }

        if (busyOrdersRes.error) {
            console.error("Errore caricamento ordini occupati:", busyOrdersRes.error);
            setWorkers([]);
            setWorkersLoading(false);
            return;
        }

        const busyOrders = (busyOrdersRes.data ?? []) as BusyOrderRow[];

        const candidateWorkers: EmployeeOption[] = ((employeeServicesRes.data ?? []) as any[])
            .map((item) => item.employees)
            .filter((employee: any) => employee && employee.is_available)
            .map((employee: any) => ({
                id: employee.id,
                name: employee.name ?? "",
            }))
            .filter(
                (worker: EmployeeOption, index: number, self: EmployeeOption[]) =>
                    index === self.findIndex((w) => w.id === worker.id)
            );

        const availableWorkers = candidateWorkers.filter((worker) => {
            const workerBusyOrders = busyOrders.filter(
                (order) => order.employee_id === worker.id
            );

            return !workerBusyOrders.some((order) =>
                rangesOverlap(
                    booking.reservation_start,
                    booking.reservation_end,
                    order.reservation_start,
                    order.reservation_end
                )
            );
        });

        setWorkers(availableWorkers);
        setWorkersLoading(false);
    };

    useEffect(() => {
        void fetchBookings();
    }, []);

    const openAssignModal = async (booking: BookingRow) => {
        setSelectedBooking(booking);
        setSelectedWorker("");
        setFinalPrice("");
        setAssignError("");
        setWorkers([]);
        setShowAssignModal(true);
        await fetchEligibleWorkers(booking);
    };

    const openDetailsModal = (booking: BookingRow) => {
        setDetailsBooking(booking);
        setShowDetailsModal(true);
    };

    const rejectBooking = async (id: number) => {
        const { error } = await supabase
            .from("bookings")
            .update({ status: "rejected" })
            .eq("id", id);

        if (error) {
            console.error("Errore rifiuto prenotazione:", error.message, error);
            alert(error.message || "Errore durante l'annullamento.");
            return;
        }

        await fetchBookings();
    };

    const assignWorker = async () => {
        if (!selectedWorker || !selectedBooking) return;

        const parsedFinalPrice = Number(finalPrice);

        if (!finalPrice.trim() || Number.isNaN(parsedFinalPrice) || parsedFinalPrice < 0) {
            setAssignError("Inserisci un prezzo finale valido.");
            return;
        }

        setAssigning(true);
        setAssignError("");

        const employeeId = Number(selectedWorker);

        const { data: conflictingOrders, error: conflictError } = await supabase
            .from("orders")
            .select("id, employee_id, reservation_start, reservation_end, status")
            .eq("employee_id", employeeId)
            .in("status", ["confirmed", "in_progress"]);

        if (conflictError) {
            console.error("Errore controllo conflitti:", conflictError);
            setAssignError("Errore durante il controllo disponibilità operatore.");
            setAssigning(false);
            return;
        }

        const hasConflict = ((conflictingOrders ?? []) as BusyOrderRow[]).some((order) =>
            rangesOverlap(
                selectedBooking.reservation_start,
                selectedBooking.reservation_end,
                order.reservation_start,
                order.reservation_end
            )
        );

        if (hasConflict) {
            setAssignError("Questo operatore ha già un ordine nello stesso giorno/orario.");
            setAssigning(false);
            await fetchEligibleWorkers(selectedBooking);
            return;
        }

        const { error: orderError } = await supabase.from("orders").insert({
            booking_id: selectedBooking.id,
            customer_id: selectedBooking.customer_id,
            boat_id: selectedBooking.boat_id,
            service_id: selectedBooking.service_id,
            employee_id: employeeId,

            customer_first_name: selectedBooking.customer_first_name,
            customer_last_name: selectedBooking.customer_last_name,

            boat_type: selectedBooking.boat_type,
            boat_length: selectedBooking.boat_length,
            boat_motor: selectedBooking.boat_motor,
            boat_storage_location: selectedBooking.boat_storage_location,

            service_title: selectedBooking.service_title,
            service_duration_minutes: selectedBooking.service_duration_minutes,

            customer_description: selectedBooking.customer_description,
            reservation_start: selectedBooking.reservation_start,
            reservation_end: selectedBooking.reservation_end,
            final_price: parsedFinalPrice,
            status: "confirmed",
        });

        if (orderError) {
            console.error("Errore creazione ordine:", orderError.message, orderError);
            setAssignError(orderError.message || "Errore durante la creazione dell'ordine.");
            setAssigning(false);
            return;
        }

        const { error: bookingError } = await supabase
            .from("bookings")
            .update({ status: "approved" })
            .eq("id", selectedBooking.id);

        if (bookingError) {
            console.error("Errore aggiornamento booking:", bookingError.message, bookingError);
            setAssignError(
                bookingError.message || "Errore durante l'aggiornamento della prenotazione."
            );
            setAssigning(false);
            return;
        }

        setShowAssignModal(false);
        setSelectedBooking(null);
        setSelectedWorker("");
        setFinalPrice("");
        setWorkers([]);
        setAssignError("");
        setAssigning(false);

        await fetchBookings();
    };

    return (
        <div>
            <h1 className="text-2xl font-bold mb-6">
                Richieste di prenotazione
            </h1>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">
                <table className="min-w-full table-fixed text-sm">
                    <thead className="border-b bg-gray-50">
                    <tr className="text-left">
                        <th className="p-4 font-semibold w-[28%]">Servizio</th>
                        <th className="p-4 font-semibold w-[18%]">Data</th>
                        <th className="p-4 font-semibold w-[12%]">Ora</th>
                        <th className="p-4 font-semibold text-center w-[14%]">Dettagli</th>
                        <th className="p-4 font-semibold text-center w-[28%]">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={5} className="text-center p-6 text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : bookings.length === 0 ? (
                        <tr>
                            <td colSpan={5} className="text-center p-6 text-gray-500">
                                Nessuna richiesta di prenotazione
                            </td>
                        </tr>
                    ) : (
                        bookings.map((booking) => (
                            <tr
                                key={booking.id}
                                className="border-b hover:bg-gray-50 transition"
                            >
                                <td className="p-4 w-[28%] align-top">
                                    <div className="flex items-center">
                    <span
                        className={`inline-flex px-4 py-2 rounded-md text-sm font-semibold ${getServiceColor(
                            booking.service_title || ""
                        )}`}
                    >
                      {booking.service_title || "-"}
                    </span>
                                    </div>
                                </td>

                                <td className="p-4 w-[18%] align-top">
                                    {formatDate(booking.reservation_start)}
                                </td>

                                <td className="p-4 w-[12%] align-top">
                                    {formatTime(booking.reservation_start)}
                                </td>

                                <td className="p-4 w-[14%] text-center align-middle">
                                    <button
                                        onClick={() => openDetailsModal(booking)}
                                        className="border px-3 py-1 rounded-md text-sm"
                                    >
                                        Dettagli
                                    </button>
                                </td>

                                <td className="p-4 w-[28%] text-center align-middle">
                                    <div className="flex items-center justify-center gap-2 whitespace-nowrap">
                                        <button
                                            onClick={() => void openAssignModal(booking)}
                                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1 rounded-md text-sm"
                                        >
                                            Conferma
                                        </button>

                                        <button
                                            onClick={() => void rejectBooking(booking.id)}
                                            className="bg-red-600 hover:bg-red-700 text-white px-4 py-1 rounded-md text-sm"
                                        >
                                            Annulla
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>

            {showAssignModal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-96 shadow">
                        <h2 className="text-lg font-bold mb-4">
                            Conferma prenotazione
                        </h2>

                        <select
                            value={selectedWorker}
                            onChange={(e) => setSelectedWorker(e.target.value)}
                            className="border w-full p-2 rounded mb-4"
                        >
                            <option value="">
                                {workersLoading ? "Caricamento operatori..." : "Seleziona operatore"}
                            </option>

                            {!workersLoading &&
                                workers.map((w) => (
                                    <option key={w.id} value={w.id}>
                                        {w.name}
                                    </option>
                                ))}
                        </select>

                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={finalPrice}
                            onChange={(e) => setFinalPrice(e.target.value)}
                            placeholder="Prezzo finale"
                            className="border w-full p-2 rounded mb-4"
                        />

                        {!workersLoading && workers.length === 0 && (
                            <p className="text-sm text-red-500 mb-4">
                                Nessun operatore disponibile per questo servizio in questa fascia oraria.
                            </p>
                        )}

                        {assignError && (
                            <p className="text-sm text-red-500 mb-4">
                                {assignError}
                            </p>
                        )}

                        <div className="flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setShowAssignModal(false);
                                    setSelectedWorker("");
                                    setSelectedBooking(null);
                                    setWorkers([]);
                                    setFinalPrice("");
                                    setAssignError("");
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void assignWorker()}
                                disabled={
                                    !selectedWorker ||
                                    workersLoading ||
                                    workers.length === 0 ||
                                    !finalPrice.trim() ||
                                    assigning
                                }
                                className="bg-green-600 text-white px-4 py-1 rounded disabled:opacity-50"
                            >
                                {assigning ? "Salvataggio..." : "Conferma assegnazione"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showDetailsModal && detailsBooking && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-[520px] shadow">
                        <h2 className="text-lg font-bold mb-4">
                            Dettagli prenotazione
                        </h2>

                        <div className="space-y-2 text-sm">
                            <p>
                                <b>Cliente:</b>{" "}
                                {`${detailsBooking.customer_first_name} ${detailsBooking.customer_last_name}`.trim() || "-"}
                            </p>

                            <p>
                                <b>Barca:</b> {detailsBooking.boat_type || "-"}
                            </p>

                            <p>
                                <b>Servizio:</b> {detailsBooking.service_title || "-"}
                            </p>

                            <p>
                                <b>Data:</b> {formatDate(detailsBooking.reservation_start)}
                            </p>

                            <p>
                                <b>Ora:</b> {formatTime(detailsBooking.reservation_start)}
                            </p>

                            <p>
                                <b>Lunghezza:</b> {detailsBooking.boat_length ?? "-"}
                            </p>

                            <p>
                                <b>Motore:</b> {detailsBooking.boat_motor || "-"}
                            </p>

                            <p>
                                <b>Deposito:</b> {detailsBooking.boat_storage_location || "-"}
                            </p>

                            <div className="pt-2">
                                <p className="font-semibold mb-1">Descrizione cliente</p>
                                <div className="border rounded-md p-3 bg-gray-50 min-h-[80px] whitespace-pre-wrap">
                                    {detailsBooking.customer_description?.trim() || "Nessuna descrizione"}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end mt-6">
                            <button
                                onClick={() => {
                                    setShowDetailsModal(false);
                                    setDetailsBooking(null);
                                }}
                                className="bg-blue-600 text-white px-4 py-1 rounded"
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