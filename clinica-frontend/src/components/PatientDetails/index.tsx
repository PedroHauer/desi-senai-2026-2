import { useState, useEffect } from "react";
import type { ChangeEvent, SubmitEvent } from "react";
import { useParams, Link } from "react-router";
import axios from "axios";
import { toast } from "react-toastify";
import Modal from "../ui/Modal";

const API_URL = "http://localhost:3000";

interface Patient {
    id: string;
    fullName: string;
    gender?: string;
    birthdate?: string;
    cpf?: string;
    phone?: string;
    email?: string;
    allergies?: string;
    specialCare?: string;
    healthInsurance?: string;
    insuranceNumber?: string;
    insuranceValidity?: string;
    address?: {
        cep?: string;
        city?: string;
        state?: string;
        street?: string;
        number?: string;
        complement?: string;
        neighborhood?: string;
        reference?: string;
    };
}

interface Consult {
    id: string;
    patientId: string | number;
    reason: string;
    date: string;
    time: string;
    description: string;
    medication: string;
    dosagePrecautions: string;
}

interface Exam {
    id: string;
    patientId: string | number;
    name: string;
    date: string;
    time: string;
    type: string;
    laboratory: string;
    documentUrl: string;
    results: string;
}

type RecordKind = "consults" | "exams";

interface Field {
    name: string;
    label: string;
    type: "text" | "date" | "time" | "url" | "textarea";
}

// Campos exibidos no formulário de edição de cada tipo de registro
const FIELDS: Record<RecordKind, Field[]> = {
    consults: [
        { name: "reason", label: "Motivo da Consulta", type: "text" },
        { name: "date", label: "Data", type: "date" },
        { name: "time", label: "Horário", type: "time" },
        { name: "description", label: "Descrição do Problema", type: "textarea" },
        { name: "medication", label: "Medicação Receitada", type: "text" },
        { name: "dosagePrecautions", label: "Dosagem e Precauções", type: "textarea" },
    ],
    exams: [
        { name: "name", label: "Nome do Exame", type: "text" },
        { name: "date", label: "Data", type: "date" },
        { name: "time", label: "Horário", type: "time" },
        { name: "type", label: "Tipo do Exame", type: "text" },
        { name: "laboratory", label: "Laboratório", type: "text" },
        { name: "documentUrl", label: "URL do Documento", type: "text" },
        { name: "results", label: "Resultados", type: "textarea" },
    ],
};

const inputClass =
    "w-full border p-2 rounded-lg focus:ring-2 focus:ring-cyan-600 outline-none";

const NOT_INFORMED = "Não informado";

// Retorna o valor ou "Não informado" quando o campo estiver vazio
const showValue = (value?: string | number): string =>
    value === undefined || value === null || String(value).trim() === ""
        ? NOT_INFORMED
        : String(value);

// Converte datas no formato aaaa-mm-dd para dd/mm/aaaa
const formatDate = (date?: string): string => {
    if (!date) return NOT_INFORMED;

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : date;
};

// Monta o endereço completo em uma linha
const formatAddress = (address?: Patient["address"]): string => {
    if (!address) return NOT_INFORMED;

    const parts = [
        [address.street, address.number].filter(Boolean).join(", "),
        address.complement,
        address.neighborhood,
        [address.city, address.state].filter(Boolean).join("/"),
        address.cep && `CEP ${address.cep}`,
        address.reference && `Ref.: ${address.reference}`,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(" - ") : NOT_INFORMED;
};

const PatientDetails = () => {
    // Lê o :id da rota /paciente/:id
    const { id } = useParams();

    const [patient, setPatient] = useState<Patient | null>(null);
    const [consults, setConsults] = useState<Consult[]>([]);
    const [exams, setExams] = useState<Exam[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    // Estado da edição (qual lista e qual registro estão sendo editados)
    const [editingKind, setEditingKind] = useState<RecordKind | null>(null);
    const [editingItem, setEditingItem] = useState<Consult | Exam | null>(null);
    const [editingData, setEditingData] = useState<Record<string, string>>({});
    const [isSaving, setIsSaving] = useState<boolean>(false);

    // Busca o paciente, as consultas e os exames dele
    useEffect(() => {
        const fetchData = async (): Promise<void> => {
            try {
                setIsLoading(true);

                const [patientRes, consultsRes, examsRes] = await Promise.all([
                    axios.get<Patient>(`${API_URL}/patients/${id}`),
                    axios.get<Consult[]>(`${API_URL}/consults`),
                    axios.get<Exam[]>(`${API_URL}/exams`),
                ]);

                // Compara como texto, pois alguns patientId estão salvos como número
                const isFromPatient = (item: { patientId: string | number }) =>
                    String(item.patientId) === String(id);

                setPatient(patientRes.data);
                setConsults(consultsRes.data.filter(isFromPatient));
                setExams(examsRes.data.filter(isFromPatient));
            } catch (error) {
                console.error("Erro ao obter dados do paciente:", error);
                toast.error("Não foi possível carregar os dados do paciente.");
                setPatient(null);
            } finally {
                setIsLoading(false);
            }
        };

        void fetchData();
    }, [id]);

    // Abre o modal de edição já preenchido com os dados do registro
    const handleEdit = (kind: RecordKind, item: Consult | Exam): void => {
        const data: Record<string, string> = { id: item.id };

        FIELDS[kind].forEach((field) => {
            data[field.name] = String(item[field.name as keyof typeof item] ?? "");
        });

        setEditingKind(kind);
        setEditingItem(item);
        setEditingData(data);
    };

    // Fecha o modal e limpa os dados da edição
    const handleCloseModal = (): void => {
        setEditingKind(null);
        setEditingItem(null);
        setEditingData({});
    };

    const handleInputChange = (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ): void => {
        const { name, value } = event.target;
        setEditingData((previous) => ({ ...previous, [name]: value }));
    };

    // Salva as alterações no JSON Server e atualiza a lista na tela
    const handleSubmit = async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
        event.preventDefault();
        if (!editingKind || !editingItem) return;

        const recordId = editingItem.id;

        try {
            setIsSaving(true);

            // PUT substitui o registro inteiro, então envia o original com as alterações
            const response = await axios.put(`${API_URL}/${editingKind}/${recordId}`, {
                ...editingItem,
                ...editingData,
                id: recordId,
                patientId: String(editingItem.patientId),
            });

            if (editingKind === "consults") {
                setConsults((list) =>
                    list.map((c) => (c.id === recordId ? response.data : c))
                );
            } else {
                setExams((list) =>
                    list.map((e) => (e.id === recordId ? response.data : e))
                );
            }

            toast.success("Registro atualizado com sucesso!");
            handleCloseModal();
        } catch (error) {
            console.error("Erro ao atualizar registro:", error);
            toast.error("Erro ao atualizar registro!");
        } finally {
            setIsSaving(false);
        }
    };

    // Exclui o registro após confirmação
    const handleDelete = async (kind: RecordKind, recordId: string): Promise<void> => {
        const label = kind === "consults" ? "esta consulta" : "este exame";
        if (!window.confirm(`Deseja realmente excluir ${label}?`)) return;

        try {
            await axios.delete(`${API_URL}/${kind}/${recordId}`);

            if (kind === "consults") {
                setConsults((list) => list.filter((c) => c.id !== recordId));
            } else {
                setExams((list) => list.filter((e) => e.id !== recordId));
            }

            toast.success("Registro excluído com sucesso!");
        } catch (error) {
            console.error("Erro ao excluir registro:", error);
            toast.error("Erro ao excluir registro!");
        }
    };

    if (isLoading) {
        return <p className="p-6 text-gray-600">Carregando...</p>;
    }

    if (!patient) {
        return (
            <section className="p-6 text-gray-800">
                <p className="mb-4">Paciente não encontrado.</p>
                <Link to="/prontuarios" className="text-cyan-700 hover:underline">
                    ← Voltar para os prontuários
                </Link>
            </section>
        );
    }

    const actionButtons = (kind: RecordKind, item: Consult | Exam) => (
        <div className="flex gap-2 shrink-0">
            <button
                type="button"
                onClick={() => handleEdit(kind, item)}
                className="bg-cyan-700 text-white px-3 py-1.5 rounded-lg hover:bg-cyan-600 transition"
            >
                Editar
            </button>
            <button
                type="button"
                onClick={() => void handleDelete(kind, item.id)}
                className="bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-500 transition"
            >
                Excluir
            </button>
        </div>
    );

    return (
        <section className="p-6 text-gray-800 w-full space-y-8">
            <Link to="/prontuarios" className="text-cyan-700 hover:underline text-sm">
                ← Voltar para os prontuários
            </Link>

            {/* Dados pessoais do paciente */}
            <div className="bg-white p-6 rounded-lg shadow-sm border">
                <h2 className="text-xl font-bold text-cyan-700 mb-4">
                    {showValue(patient.fullName)}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <p><strong>Registro:</strong> {showValue(patient.id)}</p>
                    <p><strong>CPF:</strong> {showValue(patient.cpf)}</p>
                    <p><strong>Nascimento:</strong> {formatDate(patient.birthdate)}</p>
                    <p><strong>Gênero:</strong> {showValue(patient.gender)}</p>
                    <p><strong>Telefone:</strong> {showValue(patient.phone)}</p>
                    <p><strong>Email:</strong> {showValue(patient.email)}</p>
                    <p><strong>Convênio:</strong> {showValue(patient.healthInsurance)}</p>
                    <p><strong>Nº do convênio:</strong> {showValue(patient.insuranceNumber)}</p>
                    <p><strong>Alergias:</strong> {showValue(patient.allergies)}</p>
                    <p><strong>Cuidados especiais:</strong> {showValue(patient.specialCare)}</p>
                    <p className="sm:col-span-2">
                        <strong>Endereço:</strong> {formatAddress(patient.address)}
                    </p>
                </div>
            </div>

            {/* Consultas */}
            <div>
                <h3 className="text-lg font-bold text-cyan-700 mb-3">
                    Consultas ({consults.length})
                </h3>

                {consults.length === 0 ? (
                    <p className="text-sm text-gray-500">Nenhuma consulta registrada</p>
                ) : (
                    <ul className="space-y-3">
                        {consults.map((consult) => (
                            <li
                                key={consult.id}
                                className="p-4 border rounded-lg shadow-sm flex justify-between items-start gap-4 bg-white"
                            >
                                <div className="text-sm space-y-1">
                                    <p><strong>Motivo:</strong> {showValue(consult.reason)}</p>
                                    <p><strong>Data:</strong> {formatDate(consult.date)}</p>
                                    <p><strong>Horário:</strong> {showValue(consult.time)}</p>
                                    <p><strong>Descrição:</strong> {showValue(consult.description)}</p>
                                    <p><strong>Medicação:</strong> {showValue(consult.medication)}</p>
                                    <p><strong>Dosagem:</strong> {showValue(consult.dosagePrecautions)}</p>
                                </div>
                                {actionButtons("consults", consult)}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Exames */}
            <div>
                <h3 className="text-lg font-bold text-cyan-700 mb-3">
                    Exames ({exams.length})
                </h3>

                {exams.length === 0 ? (
                    <p className="text-sm text-gray-500">Nenhum exame registrado</p>
                ) : (
                    <ul className="space-y-3">
                        {exams.map((exam) => (
                            <li
                                key={exam.id}
                                className="p-4 border rounded-lg shadow-sm flex justify-between items-start gap-4 bg-white"
                            >
                                <div className="text-sm space-y-1">
                                    <p><strong>Exame:</strong> {showValue(exam.name)}</p>
                                    <p><strong>Tipo:</strong> {showValue(exam.type)}</p>
                                    <p><strong>Data:</strong> {formatDate(exam.date)}</p>
                                    <p><strong>Horário:</strong> {showValue(exam.time)}</p>
                                    <p><strong>Laboratório:</strong> {showValue(exam.laboratory)}</p>
                                    <p><strong>Documento:</strong> {showValue(exam.documentUrl)}</p>
                                    <p><strong>Resultados:</strong> {showValue(exam.results)}</p>
                                </div>
                                {actionButtons("exams", exam)}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Modal de edição */}
            <Modal isOpen={editingKind !== null} onClose={handleCloseModal}>
                {editingKind && (
                    <>
                        <h2 className="text-lg font-bold mb-4 text-cyan-700">
                            Editar {editingKind === "consults" ? "consulta" : "exame"}
                        </h2>

                        <form onSubmit={handleSubmit} className="space-y-3">
                            {FIELDS[editingKind].map((field) => (
                                <div key={field.name}>
                                    <label
                                        htmlFor={field.name}
                                        className="block text-sm font-medium mb-1"
                                    >
                                        {field.label}
                                    </label>

                                    {field.type === "textarea" ? (
                                        <textarea
                                            id={field.name}
                                            name={field.name}
                                            value={editingData[field.name] ?? ""}
                                            onChange={handleInputChange}
                                            rows={2}
                                            className={inputClass}
                                        />
                                    ) : (
                                        <input
                                            type={field.type}
                                            id={field.name}
                                            name={field.name}
                                            value={editingData[field.name] ?? ""}
                                            onChange={handleInputChange}
                                            className={inputClass}
                                        />
                                    )}
                                </div>
                            ))}

                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-4 py-2 bg-cyan-700 text-white rounded-lg hover:bg-cyan-600 disabled:opacity-50 transition"
                                >
                                    {isSaving ? "Salvando..." : "Salvar"}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </Modal>
        </section>
    );
};

export default PatientDetails;
