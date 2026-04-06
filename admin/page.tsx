"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Anchor, Lock, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";

type SavedAdminAuth = {
    user_id: string;
    email: string;
    role: "admin";
};

type ProfileRow = {
    id: string;
    role: "admin" | "customer" | "employee" | null;
};

export default function AdminLoginPage() {
    const router = useRouter();

    const [mounted, setMounted] = useState(false);
    const [checkingSession, setCheckingSession] = useState(true);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [errorText, setErrorText] = useState("");

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!mounted) return;

        const checkAdminSession = async () => {
            try {
                const { data, error } = await supabase.auth.getSession();

                if (error) {
                    console.error("Errore sessione admin:", error);
                    localStorage.removeItem("admin_auth");
                    setCheckingSession(false);
                    return;
                }

                const session = data.session;

                if (!session?.user) {
                    localStorage.removeItem("admin_auth");
                    setCheckingSession(false);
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
                    setCheckingSession(false);
                    return;
                }

                localStorage.setItem(
                    "admin_auth",
                    JSON.stringify({
                        user_id: session.user.id,
                        email: session.user.email ?? "",
                        role: "admin",
                    } satisfies SavedAdminAuth)
                );

                router.replace("/admin/dashboard");
            } catch (err) {
                console.error("Errore verifica admin:", err);
                localStorage.removeItem("admin_auth");
                setCheckingSession(false);
            } finally {
                setCheckingSession(false);
            }
        };

        void checkAdminSession();
    }, [mounted, router]);

    const handleLogin = async (): Promise<void> => {
        setErrorText("");

        if (!email.trim() || !password.trim()) {
            setErrorText("Inserisci email e password.");
            return;
        }

        try {
            setLoading(true);

            const normalizedEmail = email.trim().toLowerCase();

            const { data, error } = await supabase.auth.signInWithPassword({
                email: normalizedEmail,
                password: password.trim(),
            });

            if (error || !data.user) {
                setErrorText("Credenziali non valide.");
                return;
            }

            const { data: profile, error: profileError } = await supabase
                .from("profiles")
                .select("id, role")
                .eq("id", data.user.id)
                .maybeSingle<ProfileRow>();

            if (profileError || !profile) {
                await supabase.auth.signOut();
                setErrorText("Profilo admin non trovato.");
                return;
            }

            if (profile.role !== "admin") {
                await supabase.auth.signOut();
                setErrorText("Accesso consentito solo agli amministratori.");
                return;
            }

            localStorage.setItem(
                "admin_auth",
                JSON.stringify({
                    user_id: data.user.id,
                    email: data.user.email ?? normalizedEmail,
                    role: "admin",
                } satisfies SavedAdminAuth)
            );

            router.replace("/admin/dashboard");
        } catch (err) {
            console.error("Errore login admin:", err);
            setErrorText("Si è verificato un errore durante l'accesso.");
        } finally {
            setLoading(false);
        }
    };

    if (!mounted || checkingSession) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-200 flex items-center justify-center px-4">
                <div className="text-slate-600 text-sm font-medium">
                    Verifica accesso...
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-200 flex items-center justify-center px-4">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                <div className="px-8 pt-10 pb-6 text-center">
                    <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg mb-4">
                        <Anchor size={30} />
                    </div>

                    <h1 className="text-2xl font-bold text-slate-900">
                        Admin Login
                    </h1>

                    <p className="text-sm text-slate-500 mt-2">
                        Accedi al pannello amministratore
                    </p>
                </div>

                <div className="px-8 pb-8">
                    <div className="space-y-4">
                        <div className="relative">
                            <UserRound
                                size={18}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                type="email"
                                placeholder="Email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                className="w-full h-12 rounded-2xl border border-slate-300 bg-slate-50 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="relative">
                            <Lock
                                size={18}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                type="password"
                                placeholder="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        void handleLogin();
                                    }
                                }}
                                className="w-full h-12 rounded-2xl border border-slate-300 bg-slate-50 pl-11 pr-4 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        {errorText ? (
                            <div className="rounded-2xl bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3">
                                {errorText}
                            </div>
                        ) : null}

                        <button
                            onClick={() => void handleLogin()}
                            disabled={loading}
                            className="w-full h-12 rounded-2xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {loading ? "Accesso..." : "Accedi"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}