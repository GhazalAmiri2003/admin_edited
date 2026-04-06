"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";

type AdminSession = {
    user_id: number;
    username: string;
    role: "admin" | "customer" | "employee";
};

export default function DashboardLayout({
                                            children,
                                        }: {
    children: React.ReactNode;
}) {
    const router = useRouter();

    const [checking, setChecking] = useState(true);
    const [authorized, setAuthorized] = useState(false);

    useEffect(() => {
        const savedAuth = localStorage.getItem("admin_auth");

        if (!savedAuth) {
            router.replace("/admin");
            return;
        }

        try {
            const session = JSON.parse(savedAuth) as AdminSession;

            if (session.role !== "admin") {
                localStorage.removeItem("admin_auth");
                router.replace("/admin");
                return;
            }

            setAuthorized(true);
            setChecking(false);
        } catch (error) {
            console.error("Errore sessione admin:", error);
            localStorage.removeItem("admin_auth");
            router.replace("/admin");
        }
    }, [router]);

    if (checking) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600">
                Verifica accesso...
            </div>
        );
    }

    if (!authorized) return null;

    return (
        <div className="min-h-screen bg-slate-100">
            <Sidebar />

            <div className="lg:ml-64 flex flex-col min-h-screen">
                <Topbar />

                <main className="flex-1 p-4 md:p-6 lg:p-8 text-slate-900">
                    {children}
                </main>
            </div>
        </div>
    );
}