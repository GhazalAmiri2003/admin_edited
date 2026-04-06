"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type OrderRow = {
    id: number;
    booking_id: number | null;
    customer_id: number;
    boat_id: number;
    service_id: number;
    employee_id: number | null;

    customer_username: string | null;
    customer_first_name: string | null;
    customer_last_name: string | null;

    boat_type: string | null;
    boat_length: number | null;
    boat_motor: string | null;
    boat_storage_location: string | null;

    service_title: string | null;
    service_duration_minutes: number | null;

    customer_description: string | null;
    reservation_start: string;
    reservation_end: string;
    final_price: number | null;
    status: string;

    employee_name: string | null;
};

type ServiceOption = {
    id: number;
    title: string;
    duration_minutes: number | null;
};

type PaymentMethod = "cash" | "card" | "transfer" | "online";

type OrderQueryRow = {
    id: number;
    booking_id: number | null;
    customer_id: number;
    boat_id: number;
    service_id: number;
    employee_id: number | null;

    customer_username: string | null;
    customer_first_name: string | null;
    customer_last_name: string | null;

    boat_type: string | null;
    boat_length: number | string | null;
    boat_motor: string | null;
    boat_storage_location: string | null;

    service_title: string | null;
    service_duration_minutes: number | null;

    customer_description: string | null;
    reservation_start: string;
    reservation_end: string;
    final_price: number | string | null;
    status: string;

    employees:
        | {
        id: number;
        name: string | null;
    }
        | {
        id: number;
        name: string | null;
    }[]
        | null;
};

type CustomerOption = {
    id: number;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
};

type BoatOption = {
    id: number;
    customer_id: number;
    boat_type: string | null;
    boat_length: number | null;
    boat_motor: string | null;
    storage_location: string | null;
};

type EmployeeOption = {
    id: number;
    name: string;
    phone: string | null;
    is_available: boolean;
    serviceIds: number[];
};

type NewOrderForm = {
    customer_id: string;
    boat_id: string;
    service_id: string;
    employee_id: string;
    reservation_date: string;
    reservation_time: string;
    final_price: string;
    customer_description: string;
};

function getSingle<T>(value: T | T[] | null | undefined): T | null {
    if (!value) return null;
    return Array.isArray(value) ? value[0] ?? null : value;
}

function getServiceColor(service: string) {
    if (service === "Lavaggio barca") return "bg-blue-100 text-blue-700";
    if (service === "Varo / Alaggio") return "bg-purple-100 text-purple-700";
    if (service === "Installazione accessori") return "bg-green-100 text-green-700";
    return "bg-gray-100 text-gray-700";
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

function toInputDate(dateString: string) {
    const d = new Date(dateString);
    const year = d.getFullYear();
    const month = `${d.getMonth() + 1}`.padStart(2, "0");
    const day = `${d.getDate()}`.padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function buildDateTime(date: string, time: string) {
    return new Date(`${date}T${time}:00`);
}

function overlap(startA: Date, endA: Date, startB: Date, endB: Date) {
    return startA < endB && endA > startB;
}

function addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60000);
}

export default function SchedulePage() {
    const [orders, setOrders] = useState<OrderRow[]>([]);
    const [services, setServices] = useState<ServiceOption[]>([]);
    const [customers, setCustomers] = useState<CustomerOption[]>([]);
    const [boats, setBoats] = useState<BoatOption[]>([]);
    const [employees, setEmployees] = useState<EmployeeOption[]>([]);
    const [loading, setLoading] = useState(true);

    const [dateFilter, setDateFilter] = useState("");
    const [serviceFilter, setServiceFilter] = useState("");

    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [detailsOrder, setDetailsOrder] = useState<OrderRow | null>(null);

    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
    const [amount, setAmount] = useState("");
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
    const [submittingPayment, setSubmittingPayment] = useState(false);

    const [showAddOrderModal, setShowAddOrderModal] = useState(false);
    const [creatingOrder, setCreatingOrder] = useState(false);
    const [newOrder, setNewOrder] = useState<NewOrderForm>({
        customer_id: "",
        boat_id: "",
        service_id: "",
        employee_id: "",
        reservation_date: "",
        reservation_time: "",
        final_price: "",
        customer_description: "",
    });

    const resetNewOrder = () => {
        setNewOrder({
            customer_id: "",
            boat_id: "",
            service_id: "",
            employee_id: "",
            reservation_date: "",
            reservation_time: "",
            final_price: "",
            customer_description: "",
        });
    };

    const fetchServices = async () => {
        const { data, error } = await supabase
            .from("services")
            .select("id, title, duration_minutes")
            .order("title", { ascending: true });

        if (error) {
            console.error("Errore caricamento servizi:", error.message, error);
            setServices([]);
            return;
        }

        setServices(
            ((data ?? []) as any[]).map((item) => ({
                id: item.id,
                title: item.title ?? "",
                duration_minutes:
                    item.duration_minutes !== null && item.duration_minutes !== undefined
                        ? Number(item.duration_minutes)
                        : null,
            }))
        );
    };

    const fetchCustomers = async () => {
        const { data, error } = await supabase
            .from("customers")
            .select("id, first_name, last_name, email, phone")
            .order("id", { ascending: false });

        if (error) {
            console.error("Errore caricamento clienti:", error.message, error);
            setCustomers([]);
            return;
        }

        setCustomers(
            ((data ?? []) as any[]).map((item) => ({
                id: item.id,
                first_name: item.first_name ?? "",
                last_name: item.last_name ?? "",
                email: item.email ?? null,
                phone: item.phone ?? null,
            }))
        );
    };

    const fetchBoats = async () => {
        const { data, error } = await supabase
            .from("boats")
            .select("id, customer_id, boat_type, boat_length, boat_motor, storage_location")
            .order("id", { ascending: false });

        if (error) {
            console.error("Errore caricamento barche:", error.message, error);
            setBoats([]);
            return;
        }

        setBoats(
            ((data ?? []) as any[]).map((item) => ({
                id: item.id,
                customer_id: item.customer_id,
                boat_type: item.boat_type ?? null,
                boat_length:
                    item.boat_length !== null && item.boat_length !== undefined
                        ? Number(item.boat_length)
                        : null,
                boat_motor: item.boat_motor ?? null,
                storage_location: item.storage_location ?? null,
            }))
        );
    };

    const fetchEmployees = async () => {
        const { data, error } = await supabase
            .from("employees")
            .select(`
                id,
                name,
                phone,
                is_available,
                employee_services (
                    service_id
                )
            `)
            .order("name", { ascending: true });

        if (error) {
            console.error("Errore caricamento operatori:", error.message, error);
            setEmployees([]);
            return;
        }

        setEmployees(
            ((data ?? []) as any[]).map((item) => ({
                id: item.id,
                name: item.name ?? "",
                phone: item.phone ?? null,
                is_available: !!item.is_available,
                serviceIds: Array.isArray(item.employee_services)
                    ? item.employee_services
                        .map((s: any) => s.service_id)
                        .filter((v: any) => v !== null && v !== undefined)
                    : [],
            }))
        );
    };

    const fetchOrders = async () => {
        setLoading(true);

        const { data, error } = await supabase
            .from("orders")
            .select(`
                id,
                booking_id,
                customer_id,
                boat_id,
                service_id,
                employee_id,
                customer_username,
                customer_first_name,
                customer_last_name,
                boat_type,
                boat_length,
                boat_motor,
                boat_storage_location,
                service_title,
                service_duration_minutes,
                customer_description,
                reservation_start,
                reservation_end,
                final_price,
                status,
                employees (
                    id,
                    name
                )
            `)
            .in("status", ["confirmed", "in_progress", "completed", "cancelled"])
            .order("reservation_start", { ascending: true });

        if (error) {
            console.error("Errore caricamento ordini:", error.message, error);
            setOrders([]);
            setLoading(false);
            return;
        }

        const rows: OrderRow[] = ((data ?? []) as OrderQueryRow[]).map((item) => {
            const employee = getSingle(item.employees);

            return {
                id: item.id,
                booking_id: item.booking_id ?? null,
                customer_id: item.customer_id,
                boat_id: item.boat_id,
                service_id: item.service_id,
                employee_id: item.employee_id ?? null,

                customer_username: item.customer_username ?? null,
                customer_first_name: item.customer_first_name ?? null,
                customer_last_name: item.customer_last_name ?? null,

                boat_type: item.boat_type ?? null,
                boat_length:
                    item.boat_length !== null && item.boat_length !== undefined
                        ? Number(item.boat_length)
                        : null,
                boat_motor: item.boat_motor ?? null,
                boat_storage_location: item.boat_storage_location ?? null,

                service_title: item.service_title ?? null,
                service_duration_minutes:
                    item.service_duration_minutes !== null &&
                    item.service_duration_minutes !== undefined
                        ? Number(item.service_duration_minutes)
                        : null,

                customer_description: item.customer_description ?? null,
                reservation_start: item.reservation_start,
                reservation_end: item.reservation_end,
                final_price:
                    item.final_price !== null && item.final_price !== undefined
                        ? Number(item.final_price)
                        : null,
                status: item.status ?? "confirmed",

                employee_name: employee?.name ?? null,
            };
        });

        setOrders(rows);
        setLoading(false);
    };

    useEffect(() => {
        void (async () => {
            await Promise.all([
                fetchServices(),
                fetchCustomers(),
                fetchBoats(),
                fetchEmployees(),
                fetchOrders(),
            ]);
        })();
    }, []);

    const filteredOrders = useMemo(() => {
        return orders.filter((order) => {
            const dateOk =
                dateFilter === "" || toInputDate(order.reservation_start) === dateFilter;

            const serviceOk =
                serviceFilter === "" || order.service_title === serviceFilter;

            return dateOk && serviceOk;
        });
    }, [orders, dateFilter, serviceFilter]);

    const selectedCustomer = useMemo(() => {
        return customers.find((c) => String(c.id) === newOrder.customer_id) ?? null;
    }, [customers, newOrder.customer_id]);

    const customerBoats = useMemo(() => {
        if (!newOrder.customer_id) return [];
        return boats.filter((boat) => String(boat.customer_id) === newOrder.customer_id);
    }, [boats, newOrder.customer_id]);

    const selectedBoat = useMemo(() => {
        return boats.find((b) => String(b.id) === newOrder.boat_id) ?? null;
    }, [boats, newOrder.boat_id]);

    const selectedService = useMemo(() => {
        return services.find((s) => String(s.id) === newOrder.service_id) ?? null;
    }, [services, newOrder.service_id]);

    const eligibleEmployees = useMemo(() => {
        if (!newOrder.service_id) {
            return employees.filter((e) => e.is_available);
        }

        const serviceId = Number(newOrder.service_id);

        let list = employees.filter(
            (employee) => employee.is_available && employee.serviceIds.includes(serviceId)
        );

        if (newOrder.reservation_date && newOrder.reservation_time && selectedService) {
            const startDate = buildDateTime(newOrder.reservation_date, newOrder.reservation_time);
            const durationMinutes = selectedService.duration_minutes ?? 60;
            const endWithBuffer = addMinutes(startDate, durationMinutes + 30);

            list = list.filter((employee) => {
                const employeeOrders = orders.filter(
                    (order) =>
                        order.employee_id === employee.id &&
                        (order.status === "confirmed" || order.status === "in_progress")
                );

                const hasConflict = employeeOrders.some((order) => {
                    const existingStart = new Date(order.reservation_start);
                    const existingEndRaw = new Date(order.reservation_end);
                    const existingEndWithBuffer = addMinutes(existingEndRaw, 30);

                    return overlap(startDate, endWithBuffer, existingStart, existingEndWithBuffer);
                });

                return !hasConflict;
            });
        }

        return list;
    }, [
        employees,
        orders,
        newOrder.service_id,
        newOrder.reservation_date,
        newOrder.reservation_time,
        selectedService,
    ]);

    useEffect(() => {
        setNewOrder((prev) => {
            const boatStillValid = customerBoats.some((boat) => String(boat.id) === prev.boat_id);
            return {
                ...prev,
                boat_id: boatStillValid ? prev.boat_id : "",
            };
        });
    }, [customerBoats]);

    useEffect(() => {
        setNewOrder((prev) => {
            const employeeStillValid = eligibleEmployees.some(
                (employee) => String(employee.id) === prev.employee_id
            );
            return {
                ...prev,
                employee_id: employeeStillValid ? prev.employee_id : "",
            };
        });
    }, [eligibleEmployees]);

    const openDetailsModal = (order: OrderRow) => {
        setDetailsOrder(order);
        setShowDetailsModal(true);
    };

    const openPaymentModal = (order: OrderRow) => {
        setSelectedOrder(order);
        setAmount(order.final_price !== null ? String(order.final_price) : "");
        setPaymentMethod("cash");
        setShowPaymentModal(true);
    };

    const confirmPayment = async () => {
        if (!selectedOrder || !amount) return;

        const parsedAmount = Number(amount);

        if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
            alert("Inserisci un importo valido.");
            return;
        }

        try {
            setSubmittingPayment(true);

            const { data: existingPayment } = await supabase
                .from("payments")
                .select("id")
                .eq("order_id", selectedOrder.id)
                .eq("payment_status", "paid")
                .maybeSingle();

            if (existingPayment) {
                alert("Per questo ordine esiste già un pagamento registrato.");
                return;
            }

            const { error: paymentError } = await supabase.from("payments").insert({
                order_id: selectedOrder.id,
                amount: parsedAmount,
                payment_status: "paid",
                payment_method: paymentMethod,
                paid_at: new Date().toISOString(),
            });

            if (paymentError) {
                console.error("Errore creazione pagamento:", paymentError.message, paymentError);
                alert(paymentError.message || "Errore durante la registrazione del pagamento.");
                return;
            }

            const { error: orderError } = await supabase
                .from("orders")
                .update({
                    status: "completed",
                    final_price: parsedAmount,
                })
                .eq("id", selectedOrder.id);

            if (orderError) {
                console.error("Errore aggiornamento ordine:", orderError.message, orderError);
                alert(orderError.message || "Errore durante l'aggiornamento dell'ordine.");
                return;
            }

            setShowPaymentModal(false);
            setSelectedOrder(null);
            setAmount("");
            setPaymentMethod("cash");

            await fetchOrders();
        } finally {
            setSubmittingPayment(false);
        }
    };

    const createManualOrder = async () => {
        if (
            !newOrder.customer_id ||
            !newOrder.boat_id ||
            !newOrder.service_id ||
            !newOrder.employee_id ||
            !newOrder.reservation_date ||
            !newOrder.reservation_time ||
            !newOrder.final_price.trim()
        ) {
            alert("Compila tutti i campi obbligatori.");
            return;
        }

        const parsedPrice = Number(newOrder.final_price);

        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
            alert("Inserisci un prezzo finale valido.");
            return;
        }

        if (!selectedCustomer || !selectedBoat || !selectedService) {
            alert("Dati selezionati non validi.");
            return;
        }

        const startDate = buildDateTime(newOrder.reservation_date, newOrder.reservation_time);
        const durationMinutes = selectedService.duration_minutes ?? 60;
        const endDate = addMinutes(startDate, durationMinutes);
        const newEndWithBuffer = addMinutes(endDate, 30);

        try {
            setCreatingOrder(true);

            const { data: employeeOrders, error: employeeOrdersError } = await supabase
                .from("orders")
                .select("id, reservation_start, reservation_end, status")
                .eq("employee_id", Number(newOrder.employee_id))
                .in("status", ["confirmed", "in_progress"]);

            if (employeeOrdersError) {
                console.error("Errore controllo disponibilità operatore:", employeeOrdersError);
                alert(employeeOrdersError.message || "Errore controllo disponibilità operatore.");
                return;
            }

            const hasConflict = ((employeeOrders ?? []) as any[]).some((order) => {
                const existingStart = new Date(order.reservation_start);
                const existingEnd = new Date(order.reservation_end);
                const existingEndWithBuffer = addMinutes(existingEnd, 30);

                return overlap(
                    startDate,
                    newEndWithBuffer,
                    existingStart,
                    existingEndWithBuffer
                );
            });

            if (hasConflict) {
                alert("Questo operatore ha già un altro ordine nello stesso orario o troppo vicino a questo slot.");
                return;
            }

            const { error: insertError } = await supabase.from("orders").insert({
                booking_id: null,
                customer_id: selectedCustomer.id,
                boat_id: selectedBoat.id,
                service_id: selectedService.id,
                employee_id: Number(newOrder.employee_id),

                customer_username: null,
                customer_first_name: selectedCustomer.first_name,
                customer_last_name: selectedCustomer.last_name,

                boat_type: selectedBoat.boat_type,
                boat_length: selectedBoat.boat_length,
                boat_motor: selectedBoat.boat_motor,
                boat_storage_location: selectedBoat.storage_location,

                service_title: selectedService.title,
                service_duration_minutes: durationMinutes,

                customer_description: newOrder.customer_description.trim() || null,
                reservation_start: startDate.toISOString(),
                reservation_end: endDate.toISOString(),
                final_price: parsedPrice,
                status: "confirmed",
            });

            if (insertError) {
                console.error("Errore creazione ordine manuale:", insertError.message, insertError);
                alert(insertError.message || "Errore durante la creazione dell'ordine.");
                return;
            }

            setShowAddOrderModal(false);
            resetNewOrder();
            await fetchOrders();
        } finally {
            setCreatingOrder(false);
        }
    };

    const cancelOrder = async (order: OrderRow) => {
        if (order.status === "completed" || order.status === "cancelled") return;

        const ok = window.confirm(
            "Vuoi annullare questo ordine? L'orario dell'operatore tornerà disponibile."
        );
        if (!ok) return;

        const { error } = await supabase
            .from("orders")
            .update({ status: "cancelled" })
            .eq("id", order.id);

        if (error) {
            console.error("Errore annullamento ordine:", error.message, error);
            alert(error.message || "Errore durante l'annullamento.");
            return;
        }

        await fetchOrders();
    };

    return (
        <div>
            <div className="flex items-center mb-6">
                <h1 className="text-2xl font-bold">Prenotazioni confermate</h1>

                <button
                    className="ml-auto bg-blue-600 text-white px-4 py-2 rounded-md"
                    onClick={() => setShowAddOrderModal(true)}
                >
                    + Aggiungi prenotazione
                </button>
            </div>

            <div className="bg-white border rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-4">
                <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="border p-2 rounded-md"
                />

                <select
                    value={serviceFilter}
                    onChange={(e) => setServiceFilter(e.target.value)}
                    className="border p-2 rounded-md"
                >
                    <option value="">Tutti i servizi</option>
                    {services.map((service) => (
                        <option key={service.id} value={service.title}>
                            {service.title}
                        </option>
                    ))}
                </select>
            </div>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">
                <table className="min-w-full table-fixed text-sm">
                    <thead className="border-b bg-gray-50">
                    <tr className="text-left">
                        <th className="p-4 font-semibold w-[20%]">Servizio</th>
                        <th className="p-4 font-semibold w-[18%]">Operatore</th>
                        <th className="p-4 font-semibold w-[14%]">Data</th>
                        <th className="p-4 font-semibold w-[10%]">Ora</th>
                        <th className="p-4 font-semibold text-center w-[12%]">Dettagli</th>
                        <th className="p-4 font-semibold text-center w-[12%]">Pagamento</th>
                        <th className="p-4 font-semibold text-center w-[14%]">Azioni</th>
                    </tr>
                    </thead>

                    <tbody>
                    {loading ? (
                        <tr>
                            <td colSpan={7} className="text-center p-6 text-gray-500">
                                Caricamento...
                            </td>
                        </tr>
                    ) : filteredOrders.length === 0 ? (
                        <tr>
                            <td colSpan={7} className="text-center p-6 text-gray-500">
                                Nessuna prenotazione trovata
                            </td>
                        </tr>
                    ) : (
                        filteredOrders.map((order) => (
                            <tr key={order.id} className="border-b hover:bg-gray-50 transition">
                                <td className="p-4 w-[20%] align-top">
                                    <div className="flex items-center">
                                            <span
                                                className={`inline-flex px-4 py-2 rounded-full text-sm font-medium ${getServiceColor(
                                                    order.service_title || ""
                                                )}`}
                                            >
                                                {order.service_title || "-"}
                                            </span>
                                    </div>
                                </td>

                                <td className="p-4 w-[18%] align-top">
                                    {order.employee_name || "-"}
                                </td>

                                <td className="p-4 w-[14%] align-top">
                                    {formatDate(order.reservation_start)}
                                </td>

                                <td className="p-4 w-[10%] align-top">
                                    {formatTime(order.reservation_start)}
                                </td>

                                <td className="p-4 w-[12%] text-center align-middle">
                                    <button
                                        onClick={() => openDetailsModal(order)}
                                        className="border px-3 py-1 rounded-md text-sm"
                                    >
                                        Dettagli
                                    </button>
                                </td>

                                <td className="p-4 w-[12%] text-center align-middle">
                                    {order.status === "completed" ? (
                                        <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-medium">
                                                Completato
                                            </span>
                                    ) : order.status === "cancelled" ? (
                                        <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-sm font-medium">
                                                Annullato
                                            </span>
                                    ) : (
                                        <button
                                            onClick={() => openPaymentModal(order)}
                                            className="bg-blue-600 text-white px-3 py-1 rounded-md hover:bg-blue-700 text-sm"
                                        >
                                            Completa
                                        </button>
                                    )}
                                </td>

                                <td className="p-4 w-[14%] text-center align-middle">
                                    {order.status === "confirmed" || order.status === "in_progress" ? (
                                        <button
                                            onClick={() => void cancelOrder(order)}
                                            className="bg-red-600 text-white px-3 py-1 rounded-md hover:bg-red-700 text-sm"
                                        >
                                            Annulla
                                        </button>
                                    ) : (
                                        <span className="text-gray-400 text-sm">-</span>
                                    )}
                                </td>
                            </tr>
                        ))
                    )}
                    </tbody>
                </table>
            </div>

            {showAddOrderModal && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
                    <div className="bg-white rounded-lg w-full max-w-[620px] max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b">
                            <h2 className="text-lg font-bold">Aggiungi prenotazione manuale</h2>
                        </div>

                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium mb-1">Cliente</label>
                                <select
                                    value={newOrder.customer_id}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            customer_id: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                >
                                    <option value="">Seleziona cliente</option>
                                    {customers.map((customer) => (
                                        <option key={customer.id} value={customer.id}>
                                            {`${customer.first_name} ${customer.last_name}`.trim()}
                                            {customer.email ? ` — ${customer.email}` : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium mb-1">Barca</label>
                                <select
                                    value={newOrder.boat_id}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            boat_id: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                    disabled={!newOrder.customer_id}
                                >
                                    <option value="">Seleziona barca</option>
                                    {customerBoats.map((boat) => (
                                        <option key={boat.id} value={boat.id}>
                                            {boat.boat_type || "Barca"}
                                            {boat.boat_length !== null ? ` — ${boat.boat_length}` : ""}
                                            {boat.boat_motor ? ` — ${boat.boat_motor}` : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Servizio</label>
                                <select
                                    value={newOrder.service_id}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            service_id: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                >
                                    <option value="">Seleziona servizio</option>
                                    {services.map((service) => (
                                        <option key={service.id} value={service.id}>
                                            {service.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Data</label>
                                <input
                                    type="date"
                                    value={newOrder.reservation_date}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            reservation_date: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Ora</label>
                                <input
                                    type="time"
                                    value={newOrder.reservation_time}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            reservation_time: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-1">Operatore</label>
                                <select
                                    value={newOrder.employee_id}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            employee_id: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                >
                                    <option value="">Seleziona operatore</option>
                                    {eligibleEmployees.map((employee) => (
                                        <option key={employee.id} value={employee.id}>
                                            {employee.name}
                                            {employee.phone ? ` — ${employee.phone}` : ""}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium mb-1">Prezzo finale (€)</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={newOrder.final_price}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            final_price: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded"
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium mb-1">Descrizione cliente</label>
                                <textarea
                                    value={newOrder.customer_description}
                                    onChange={(e) =>
                                        setNewOrder((prev) => ({
                                            ...prev,
                                            customer_description: e.target.value,
                                        }))
                                    }
                                    className="border w-full p-2 rounded min-h-[110px]"
                                />
                            </div>
                        </div>

                        <div className="p-6 border-t flex justify-end gap-2">
                            <button
                                onClick={() => {
                                    setShowAddOrderModal(false);
                                    resetNewOrder();
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void createManualOrder()}
                                disabled={creatingOrder}
                                className="bg-blue-600 text-white px-4 py-1 rounded disabled:opacity-50"
                            >
                                {creatingOrder ? "Salvataggio..." : "Salva ordine"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showPaymentModal && selectedOrder && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg w-[380px]">
                        <h2 className="text-lg font-bold mb-4">Inserisci pagamento</h2>

                        <input
                            type="number"
                            placeholder="Importo (€)"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="border w-full p-2 rounded mb-3"
                        />

                        <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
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
                                    setShowPaymentModal(false);
                                    setSelectedOrder(null);
                                    setAmount("");
                                    setPaymentMethod("cash");
                                }}
                                className="border px-3 py-1 rounded"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={() => void confirmPayment()}
                                disabled={submittingPayment}
                                className="bg-green-600 text-white px-4 py-1 rounded disabled:opacity-50"
                            >
                                {submittingPayment ? "Salvataggio..." : "Conferma"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showDetailsModal && detailsOrder && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg w-[560px]">
                        <h2 className="text-lg font-bold mb-4">Dettagli prenotazione</h2>

                        <div className="space-y-2 text-sm">
                            <p>
                                <b>Cliente:</b>{" "}
                                {`${detailsOrder.customer_first_name ?? ""} ${detailsOrder.customer_last_name ?? ""}`.trim() || "-"}
                            </p>

                            <p>
                                <b>Username cliente:</b> {detailsOrder.customer_username || "-"}
                            </p>

                            <p>
                                <b>Barca:</b> {detailsOrder.boat_type || "-"}
                            </p>

                            <p>
                                <b>Servizio:</b> {detailsOrder.service_title || "-"}
                            </p>

                            <p>
                                <b>Operatore:</b> {detailsOrder.employee_name || "-"}
                            </p>

                            <p>
                                <b>Data:</b> {formatDate(detailsOrder.reservation_start)}
                            </p>

                            <p>
                                <b>Ora:</b> {formatTime(detailsOrder.reservation_start)}
                            </p>

                            <p>
                                <b>Lunghezza:</b> {detailsOrder.boat_length ?? "-"}
                            </p>

                            <p>
                                <b>Motore:</b> {detailsOrder.boat_motor || "-"}
                            </p>

                            <p>
                                <b>Deposito:</b> {detailsOrder.boat_storage_location || "-"}
                            </p>

                            <p>
                                <b>Prezzo finale:</b> {detailsOrder.final_price ?? "-"}
                            </p>

                            <p>
                                <b>Stato:</b> {detailsOrder.status || "-"}
                            </p>

                            <div className="pt-2">
                                <p className="font-semibold mb-1">Descrizione cliente</p>
                                <div className="border rounded-md p-3 bg-gray-50 min-h-[80px] whitespace-pre-wrap">
                                    {detailsOrder.customer_description?.trim() || "Nessuna descrizione"}
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end mt-6">
                            <button
                                onClick={() => {
                                    setShowDetailsModal(false);
                                    setDetailsOrder(null);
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