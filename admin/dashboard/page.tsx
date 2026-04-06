"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
} from "recharts";
import { supabase } from "@/lib/supabase";

type ProfileRow = {
    id: string;
    role: string | null;
};

type BookingCountRow = {
    id: number;
    status: string | null;
};

type EmployeeRow = {
    id: number;
    is_available: boolean | null;
};

type PaymentRevenueRow = {
    amount: number | string | null;
    payment_status: string | null;
    paid_at: string | null;
    created_at: string | null;
};

type OrderServiceRow = {
    id: number;
    service_title: string | null;
};

type UpcomingOrderRow = {
    id: number;
    customer_first_name: string | null;
    customer_last_name: string | null;
    boat_type: string | null;
    service_title: string | null;
    reservation_start: string | null;
    status: string | null;
};

type RevenueChartItem = {
    day: string;
    revenue: number;
};

type ServiceChartItem = {
    name: string;
    value: number;
};

type UpcomingItem = {
    id: number;
    customer: string;
    boat: string;
    service: string;
    time: string;
};

const COLORS = ["#3B82F6", "#8B5CF6", "#10B981", "#F59E0B", "#EF4444"];

function getDayShortLabel(date: Date): string {
    const labels = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
    return labels[date.getDay()];
}

function isSameDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function getStartOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function formatEuro(value: number): string {
    return `€${value.toFixed(0)}`;
}

function formatUpcomingTime(dateString: string | null): string {
    if (!dateString) return "-";

    const date = new Date(dateString);
    const now = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);

    const time = date.toLocaleTimeString("it-IT", {
        hour: "2-digit",
        minute: "2-digit",
    });

    if (isSameDay(date, now)) return `Oggi — ${time}`;
    if (isSameDay(date, tomorrow)) return `Domani — ${time}`;

    return `${date.toLocaleDateString("it-IT")} — ${time}`;
}

function buildCustomerName(firstName: string | null, lastName: string | null): string {
    return `${firstName ?? ""} ${lastName ?? ""}`.trim() || "Cliente";
}

export default function DashboardPage() {
    const router = useRouter();

    const [mounted, setMounted] = useState(false);
    const [checkingAuth, setCheckingAuth] = useState(true);
    const [loading, setLoading] = useState(true);

    const [pendingBookingsCount, setPendingBookingsCount] = useState(0);
    const [todayScheduleCount, setTodayScheduleCount] = useState(0);
    const [activeWorkersCount, setActiveWorkersCount] = useState(0);
    const [totalWorkersCount, setTotalWorkersCount] = useState(0);
    const [weeklyRevenueTotal, setWeeklyRevenueTotal] = useState(0);

    const [revenueData, setRevenueData] = useState<RevenueChartItem[]>([]);
    const [serviceData, setServiceData] = useState<ServiceChartItem[]>([]);
    const [upcoming, setUpcoming] = useState<UpcomingItem[]>([]);

    useEffect(() => {
        setMounted(true);
    }, []);

    const fetchDashboardData = async () => {
        setLoading(true);

        const today = getStartOfDay(new Date());
        const sevenDaysAgo = getStartOfDay(new Date());
        sevenDaysAgo.setDate(today.getDate() - 6);

        const [
            bookingsRes,
            workersRes,
            paymentsRes,
            ordersForServicesRes,
            upcomingOrdersRes,
        ] = await Promise.all([
            supabase.from("bookings").select("id, status"),
            supabase.from("employees").select("id, is_available"),
            supabase.from("payments").select("amount, payment_status, paid_at, created_at"),
            supabase
                .from("orders")
                .select("id, service_title")
                .in("status", ["confirmed", "in_progress", "completed"]),
            supabase
                .from("orders")
                .select(`
                    id,
                    customer_first_name,
                    customer_last_name,
                    boat_type,
                    service_title,
                    reservation_start,
                    status
                `)
                .in("status", ["confirmed", "in_progress"])
                .order("reservation_start", { ascending: true })
                .limit(3),
        ]);

        if (bookingsRes.error) console.error("Errore bookings:", bookingsRes.error);
        if (workersRes.error) console.error("Errore workers:", workersRes.error);
        if (paymentsRes.error) console.error("Errore payments:", paymentsRes.error);
        if (ordersForServicesRes.error) console.error("Errore services chart:", ordersForServicesRes.error);
        if (upcomingOrdersRes.error) console.error("Errore upcoming:", upcomingOrdersRes.error);

        const bookings = (bookingsRes.data ?? []) as BookingCountRow[];
        const workers = (workersRes.data ?? []) as EmployeeRow[];
        const payments = (paymentsRes.data ?? []) as PaymentRevenueRow[];
        const ordersForServices = (ordersForServicesRes.data ?? []) as OrderServiceRow[];
        const upcomingOrders = (upcomingOrdersRes.data ?? []) as UpcomingOrderRow[];

        const pendingCount = bookings.filter(
            (b) => (b.status ?? "").toLowerCase() === "pending"
        ).length;
        setPendingBookingsCount(pendingCount);

        const paidPayments = payments.filter(
            (p) => (p.payment_status ?? "").toLowerCase() === "paid"
        );

        const weeklyRevenueRows = paidPayments.filter((p) => {
            const base = p.paid_at ?? p.created_at;
            if (!base) return false;
            return new Date(base) >= sevenDaysAgo;
        });

        const weeklyRevenue = weeklyRevenueRows.reduce(
            (sum, p) => sum + Number(p.amount ?? 0),
            0
        );
        setWeeklyRevenueTotal(weeklyRevenue);

        const activeWorkers = workers.filter((w) => !!w.is_available).length;
        setActiveWorkersCount(activeWorkers);
        setTotalWorkersCount(workers.length);

        const todaySchedule = upcomingOrders.filter((o) => {
            if (!o.reservation_start) return false;
            return isSameDay(new Date(o.reservation_start), new Date());
        }).length;
        setTodayScheduleCount(todaySchedule);

        const nextRevenueData: RevenueChartItem[] = Array.from({ length: 7 }).map((_, index) => {
            const dayDate = new Date(sevenDaysAgo);
            dayDate.setDate(sevenDaysAgo.getDate() + index);

            const revenue = paidPayments
                .filter((payment) => {
                    const base = payment.paid_at ?? payment.created_at;
                    if (!base) return false;
                    return isSameDay(new Date(base), dayDate);
                })
                .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);

            return {
                day: getDayShortLabel(dayDate),
                revenue,
            };
        });

        setRevenueData(nextRevenueData);

        const serviceMap = new Map<string, number>();
        ordersForServices.forEach((order) => {
            const serviceName = order.service_title?.trim() || "Altro";
            serviceMap.set(serviceName, (serviceMap.get(serviceName) ?? 0) + 1);
        });

        const nextServiceData: ServiceChartItem[] = Array.from(serviceMap.entries())
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        setServiceData(nextServiceData);

        const nextUpcoming: UpcomingItem[] = upcomingOrders.map((item) => ({
            id: item.id,
            customer: buildCustomerName(item.customer_first_name, item.customer_last_name),
            boat: item.boat_type || "-",
            service: item.service_title || "-",
            time: formatUpcomingTime(item.reservation_start),
        }));

        setUpcoming(nextUpcoming);
        setLoading(false);
    };

    useEffect(() => {
        if (!mounted) return;

        const checkAdmin = async () => {
            try {
                const {
                    data: { session },
                    error: sessionError,
                } = await supabase.auth.getSession();

                if (sessionError || !session?.user) {
                    localStorage.removeItem("admin_auth");
                    router.replace("/admin/login");
                    return;
                }

                const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("id, role")
                    .eq("id", session.user.id)
                    .maybeSingle<ProfileRow>();

                if (profileError || !profile || profile.role !== "admin") {
                    await supabase.auth.signOut();
                    localStorage.removeItem("admin_auth");
                    router.replace("/admin/login");
                    return;
                }

                setCheckingAuth(false);
                await fetchDashboardData();
            } catch (error) {
                console.error("Errore verifica admin:", error);
                localStorage.removeItem("admin_auth");
                router.replace("/admin/login");
            }
        };

        void checkAdmin();
    }, [mounted, router]);

    useEffect(() => {
        if (!mounted) return;

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            if (!session?.user) {
                localStorage.removeItem("admin_auth");
                router.replace("/admin/login");
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [mounted, router]);

    const safeRevenueData = useMemo(() => {
        if (revenueData.length > 0) return revenueData;

        return [
            { day: "Lun", revenue: 0 },
            { day: "Mar", revenue: 0 },
            { day: "Mer", revenue: 0 },
            { day: "Gio", revenue: 0 },
            { day: "Ven", revenue: 0 },
            { day: "Sab", revenue: 0 },
            { day: "Dom", revenue: 0 },
        ];
    }, [revenueData]);

    const safeServiceData = useMemo(() => {
        if (serviceData.length > 0) return serviceData;
        return [{ name: "Nessun servizio", value: 1 }];
    }, [serviceData]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        localStorage.removeItem("admin_auth");
        router.replace("/admin/login");
    };

    if (!mounted || checkingAuth) {
        return (
            <div className="space-y-8">
                <h1 className="text-2xl font-bold">Dashboard</h1>
                <div className="bg-white border rounded-lg p-6">Caricamento...</div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">Dashboard</h1>

                <div className="flex items-center gap-3">



                </div>
            </div>

            <div className="grid grid-cols-4 gap-6">
                <Link
                    href="/admin/dashboard/bookings"
                    className="bg-white border rounded-lg p-5 hover:shadow"
                >
                    <p className="text-sm text-gray-500">
                        Prenotazioni in attesa
                    </p>

                    <p className="text-2xl font-bold">
                        {loading ? "..." : pendingBookingsCount}
                    </p>
                </Link>

                <Link
                    href="/admin/dashboard/schedule"
                    className="bg-white border rounded-lg p-5 hover:shadow"
                >
                    <p className="text-sm text-gray-500">
                        Programma di oggi
                    </p>

                    <p className="text-2xl font-bold">
                        {loading ? "..." : todayScheduleCount}
                    </p>
                </Link>

                <Link
                    href="/admin/dashboard/workers"
                    className="bg-white border rounded-lg p-5 hover:shadow"
                >
                    <p className="text-sm text-gray-500">
                        Operatori attivi
                    </p>

                    <p className="text-2xl font-bold">
                        {loading ? "..." : `${activeWorkersCount} / ${totalWorkersCount}`}
                    </p>
                </Link>

                <Link
                    href="/admin/dashboard/invoices"
                    className="bg-white border rounded-lg p-5 hover:shadow"
                >
                    <p className="text-sm text-gray-500">
                        Ricavi settimanali
                    </p>

                    <p className="text-2xl font-bold">
                        {loading ? "..." : formatEuro(weeklyRevenueTotal)}
                    </p>
                </Link>
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="bg-white border rounded-lg p-6">
                    <div className="flex justify-between mb-4">
                        <h2 className="font-semibold">
                            Prossime prenotazioni
                        </h2>

                        <Link
                            href="/admin/dashboard/schedule"
                            className="text-sm text-blue-600"
                        >
                            Vedi tutto
                        </Link>
                    </div>

                    <div className="space-y-4">
                        {loading ? (
                            <div className="text-sm text-gray-500">Caricamento...</div>
                        ) : upcoming.length === 0 ? (
                            <div className="text-sm text-gray-500">
                                Nessuna prenotazione imminente
                            </div>
                        ) : (
                            upcoming.map((item) => (
                                <div
                                    key={item.id}
                                    className="border rounded-md p-4 hover:bg-gray-50"
                                >
                                    <p className="font-medium">
                                        {item.customer}
                                    </p>

                                    <p className="text-sm text-gray-500">
                                        {item.boat}
                                    </p>

                                    <p className="text-sm mt-1">
                                        {item.service}
                                    </p>

                                    <p className="text-xs text-gray-400 mt-1">
                                        {item.time}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="bg-white border rounded-lg p-6">
                    <h2 className="font-semibold mb-4">
                        Ricavi settimanali
                    </h2>

                    <ResponsiveContainer width="100%" height={250}>
                        <BarChart data={safeRevenueData}>
                            <XAxis dataKey="day" />
                            <YAxis />
                            <Tooltip />
                            <Bar
                                dataKey="revenue"
                                fill="#3B82F6"
                                radius={[6, 6, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="bg-white border rounded-lg p-6">
                    <h2 className="font-semibold mb-4">
                        Distribuzione servizi
                    </h2>

                    <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                            <Pie
                                data={safeServiceData}
                                dataKey="value"
                                nameKey="name"
                                innerRadius={60}
                                outerRadius={90}
                                paddingAngle={3}
                            >
                                {safeServiceData.map((entry, index) => (
                                    <Cell
                                        key={`${entry.name}-${index}`}
                                        fill={COLORS[index % COLORS.length]}
                                    />
                                ))}
                            </Pie>

                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                </div>

                <div className="bg-white border rounded-lg p-6">
                    <h2 className="font-semibold mb-4">
                        Azioni rapide
                    </h2>

                    <div className="grid grid-cols-2 gap-4">
                        <Link
                            href="/admin/dashboard/bookings"
                            className="border rounded-md p-4 text-center hover:bg-gray-50"
                        >
                            Aggiungi prenotazione
                        </Link>

                        <Link
                            href="/admin/dashboard/customers"
                            className="border rounded-md p-4 text-center hover:bg-gray-50"
                        >
                            Aggiungi cliente
                        </Link>

                        <Link
                            href="/admin/dashboard/boats"
                            className="border rounded-md p-4 text-center hover:bg-gray-50"
                        >
                            Aggiungi barca
                        </Link>

                        <Link
                            href="/admin/dashboard/invoices"
                            className="border rounded-md p-4 text-center hover:bg-gray-50"
                        >
                            Aggiungi fattura
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}