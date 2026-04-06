import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type CreateCustomerBody = {
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string | null;
    password?: string;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
    },
});

export async function POST(req: Request) {
    try {
        const body = (await req.json()) as CreateCustomerBody;

        const firstName = body.first_name?.trim() ?? "";
        const lastName = body.last_name?.trim() ?? "";
        const email = body.email?.trim().toLowerCase() ?? "";
        const phone = body.phone?.trim() || null;
        const password = body.password?.trim() ?? "";

        if (!firstName || !lastName || !email || !password) {
            return NextResponse.json(
                { error: "Compila nome, cognome, email e password." },
                { status: 400 }
            );
        }

        const { data: existingAuthUsers, error: listUsersError } =
            await adminSupabase.auth.admin.listUsers();

        if (listUsersError) {
            return NextResponse.json(
                { error: listUsersError.message || "Errore verifica utente esistente." },
                { status: 400 }
            );
        }

        const alreadyExists = existingAuthUsers.users.some(
            (user) => (user.email ?? "").toLowerCase() === email
        );

        if (alreadyExists) {
            return NextResponse.json(
                { error: "Esiste già un utente con questa email." },
                { status: 400 }
            );
        }

        const { data: createdUser, error: createUserError } =
            await adminSupabase.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: {
                    first_name: firstName,
                    last_name: lastName,
                    phone,
                },
            });

        if (createUserError || !createdUser.user) {
            return NextResponse.json(
                { error: createUserError?.message || "Errore creazione auth user." },
                { status: 400 }
            );
        }

        const authUserId = createdUser.user.id;

        const { error: profileError } = await adminSupabase
            .from("profiles")
            .upsert(
                {
                    id: authUserId,
                    role: "customer",
                },
                { onConflict: "id" }
            );

        if (profileError) {
            await adminSupabase.auth.admin.deleteUser(authUserId);

            return NextResponse.json(
                { error: profileError.message || "Errore creazione profilo." },
                { status: 400 }
            );
        }

        await new Promise((resolve) => setTimeout(resolve, 500));

        const { data: customerRow, error: customerFetchError } = await adminSupabase
            .from("customers")
            .select("id, user_id")
            .eq("user_id", authUserId)
            .maybeSingle();

        if (customerFetchError || !customerRow) {
            await adminSupabase.from("profiles").delete().eq("id", authUserId);
            await adminSupabase.auth.admin.deleteUser(authUserId);

            return NextResponse.json(
                { error: "Customer non creato dal trigger." },
                { status: 400 }
            );
        }

        const { error: customerUpdateError } = await adminSupabase
            .from("customers")
            .update({
                first_name: firstName,
                last_name: lastName,
                email,
                phone,
            })
            .eq("user_id", authUserId);

        if (customerUpdateError) {
            await adminSupabase.from("profiles").delete().eq("id", authUserId);
            await adminSupabase.auth.admin.deleteUser(authUserId);

            return NextResponse.json(
                { error: customerUpdateError.message || "Errore aggiornamento customer." },
                { status: 400 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Cliente creato correttamente.",
            user_id: authUserId,
            customer_id: customerRow.id,
        });
    } catch (error) {
        console.error("API /api/admin/customers error:", error);

        return NextResponse.json(
            { error: "Errore interno del server." },
            { status: 500 }
        );
    }
}