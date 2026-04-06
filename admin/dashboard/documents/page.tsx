"use client";

import { useState } from "react";

type DocumentType = "Barche" | "Clienti" | "Servizi";

type Document = {
    id: number;
    name: string;
    type: DocumentType;
    linkedId: number;
    linkedName: string;
    date: string;
};

const boats = [
    {
        id: 1,
        name: "Sea Ray 300",
        hin: "SER12345",
    },
    {
        id: 2,
        name: "Yamaha 250",
        hin: "YAM88922",
    },
];

const customers = [
    {
        id: 1,
        name: "Marco Rossi",
    },
    {
        id: 2,
        name: "Luca Bianchi",
    },
];

const initialDocuments: Document[] = [
    {
        id: 1,
        name: "Insurance.pdf",
        type: "Barche",
        linkedId: 1,
        linkedName: "Sea Ray 300 (#SER12345)",
        date: "2026-03-10",
    },
    {
        id: 2,
        name: "Passport.pdf",
        type: "Clienti",
        linkedId: 1,
        linkedName: "Marco Rossi",
        date: "2026-03-05",
    },
];

export default function DocumentsPage() {

    const [documents, setDocuments] = useState(initialDocuments);

    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");

    const [showUpload, setShowUpload] = useState(false);

    const [newDoc, setNewDoc] = useState({
        name: "",
        type: "Boat" as DocumentType,
        linkedId: "",
    });

    const filteredDocs = documents.filter((doc) => {

        const matchSearch =
            doc.name.toLowerCase().includes(search.toLowerCase()) ||
            doc.linkedName.toLowerCase().includes(search.toLowerCase());

        const matchFilter =
            filter === "Tutti" || doc.type === filter;

        return matchSearch && matchFilter;

    });

    const deleteDocument = (id: number) => {

        setDocuments(documents.filter((d) => d.id !== id));

    };

    const uploadDocument = () => {

        if (!newDoc.name || !newDoc.linkedId) return;

        let linkedName = "";

        if (newDoc.type === "Barche") {

            const boat = boats.find(
                (b) => b.id === Number(newDoc.linkedId)
            );

            if (boat) linkedName = `${boat.name} (#${boat.hin})`;

        }

        if (newDoc.type === "Clienti") {

            const c = customers.find(
                (c) => c.id === Number(newDoc.linkedId)
            );

            if (c) linkedName = c.name;

        }

        const doc: Document = {
            id: Date.now(),
            name: newDoc.name,
            type: newDoc.type,
            linkedId: Number(newDoc.linkedId),
            linkedName,
            date: new Date().toISOString().split("T")[0],
        };

        setDocuments([...documents, doc]);

        setShowUpload(false);

        setNewDoc({
            name: "",
            type: "Barche",
            linkedId: "",
        });

    };

    const getLinkedOptions = () => {

        if (newDoc.type === "Barche")

            return boats.map((b) => ({
                id: b.id,
                label: `${b.name} (#${b.hin})`,
            }));

        if (newDoc.type === "Clienti")

            return customers.map((c) => ({
                id: c.id,
                label: c.name,
            }));

        return [];

    };

    return (

        <div>

            <h1 className="text-2xl font-bold mb-6">
                Documenti
            </h1>

            <div className="bg-white border rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-4">

                <input
                    placeholder="Cerca documenti..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border p-2 rounded-md w-64"
                />

                <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="border p-2 rounded-md"
                >

                    <option>Tutti</option>
                    <option>Barche</option>
                    <option>Clienti</option>
                    <option>Servizi</option>

                </select>

                <button
                    onClick={() => setShowUpload(true)}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                    + Carica documento
                </button>

            </div>

            <div className="bg-white border rounded-lg shadow overflow-x-auto">

                <table className="min-w-full text-sm">

                    <thead className="bg-gray-50 border-b">

                    <tr>

                        <th className="p-4 text-left">Documento</th>
                        <th className="p-4 text-left">Associato a</th>
                        <th className="p-4 text-left">Tipo</th>
                        <th className="p-4 text-left">Data</th>
                        <th className="p-4 text-center">Azioni</th>

                    </tr>

                    </thead>

                    <tbody>

                    {filteredDocs.length === 0 && (

                        <tr>

                            <td colSpan={5} className="text-center p-6 text-gray-500">
                                Nessun documento trovato
                            </td>

                        </tr>

                    )}

                    {filteredDocs.map((doc) => (

                        <tr key={doc.id} className="border-b hover:bg-gray-50">

                            <td className="p-4">{doc.name}</td>

                            <td className="p-4">{doc.linkedName}</td>

                            <td className="p-4">{doc.type}</td>

                            <td className="p-4">{doc.date}</td>

                            <td className="p-4 text-center space-x-4">

                                <button className="text-blue-600 hover:underline">
                                    Scarica
                                </button>

                                <button
                                    onClick={() => deleteDocument(doc.id)}
                                    className="text-red-600 hover:underline"
                                >
                                    Elimina
                                </button>

                            </td>

                        </tr>

                    ))}

                    </tbody>

                </table>

            </div>

            {showUpload && (

                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

                    <div className="bg-white rounded-xl p-6 w-[420px]">

                        <h2 className="text-lg font-bold mb-4">
                            Carica documento
                        </h2>

                        <label className="border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center text-gray-500 cursor-pointer hover:border-blue-500">

                            Trascina il file qui

                            <span className="text-xs mt-1">
                                oppure clicca per selezionare
                            </span>

                            <input type="file" className="hidden" />

                        </label>

                        <input
                            placeholder="Nome documento"
                            value={newDoc.name}
                            onChange={(e) =>
                                setNewDoc({
                                    ...newDoc,
                                    name: e.target.value,
                                })
                            }
                            className="border w-full p-2 rounded-md mt-4"
                        />

                        <select
                            value={newDoc.type}
                            onChange={(e) =>
                                setNewDoc({
                                    ...newDoc,
                                    type: e.target.value as DocumentType,
                                    linkedId: "",
                                })
                            }
                            className="border w-full p-2 rounded-md mt-3"
                        >

                            <option value="Boat">Barca</option>
                            <option value="Customer">Cliente</option>
                            <option value="Service">Servizio</option>

                        </select>

                        <select
                            value={newDoc.linkedId}
                            onChange={(e) =>
                                setNewDoc({
                                    ...newDoc,
                                    linkedId: e.target.value,
                                })
                            }
                            className="border w-full p-2 rounded-md mt-3"
                        >

                            <option value="">Seleziona</option>

                            {getLinkedOptions().map((o) => (

                                <option key={o.id} value={o.id}>
                                    {o.label}
                                </option>

                            ))}

                        </select>

                        <div className="flex justify-end gap-2 mt-5">

                            <button
                                onClick={() => setShowUpload(false)}
                                className="border px-3 py-1 rounded-md"
                            >
                                Annulla
                            </button>

                            <button
                                onClick={uploadDocument}
                                className="bg-blue-600 text-white px-4 py-1 rounded-md"
                            >
                                Carica
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </div>

    );
}