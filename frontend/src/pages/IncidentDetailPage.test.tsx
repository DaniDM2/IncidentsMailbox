import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { IncidentDetailPage } from "./IncidentDetailPage";
import { demoUsers } from "../test/users";

const getIncident = vi.fn();
const listAssignees = vi.fn();
const listCategories = vi.fn();
const listClusters = vi.fn();
const addClusterMember = vi.fn();
const removeClusterMember = vi.fn();
const updateIncident = vi.fn();
const uploadIncidentAttachment = vi.fn();
const listIncidentComments = vi.fn();
const createIncidentComment = vi.fn();
const navigate = vi.fn();

vi.mock("../services/incidents", async () => {
  const actual = await vi.importActual<typeof import("../services/incidents")>(
    "../services/incidents",
  );
  return {
    ...actual,
    getIncident: (...args: unknown[]) => getIncident(...args),
    listAssignees: (...args: unknown[]) => listAssignees(...args),
    updateIncident: (...args: unknown[]) => updateIncident(...args),
    uploadIncidentAttachment: (...args: unknown[]) =>
      uploadIncidentAttachment(...args),
    deleteIncident: vi.fn(),
  };
});

vi.mock("../services/comments", () => ({
  listIncidentComments: (...args: unknown[]) => listIncidentComments(...args),
  createIncidentComment: (...args: unknown[]) => createIncidentComment(...args),
}));

vi.mock("../services/categories", () => ({
  listCategories: (...args: unknown[]) => listCategories(...args),
}));

vi.mock("../services/clusters", () => ({
  listClusters: (...args: unknown[]) => listClusters(...args),
  addClusterMember: (...args: unknown[]) => addClusterMember(...args),
  removeClusterMember: (...args: unknown[]) => removeClusterMember(...args),
}));

vi.mock("../components/IncidentMap", () => ({
  IncidentMap: ({
    markers,
  }: {
    markers: { id: string; title: string }[];
  }) => (
    <div data-testid="incident-map">
      {markers.map((marker) => (
        <span key={marker.id}>{marker.title}</span>
      ))}
    </div>
  ),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => navigate,
  };
});

const { technician, citizen, admin } = demoUsers;

const incident = {
  id: "i1",
  title: "Farola rota",
  description: "No enciende",
  address: "Plaza 1",
  latitude: null,
  longitude: null,
  status: "OPEN" as const,
  priority: "MEDIUM" as const,
  categoryId: "cat-1",
  categoryName: "Alumbrado público",
  reporterId: "citizen-1",
  assigneeId: null,
  assigneeName: null,
  attachments: [],
  createdAt: "2026-08-31T10:00:00.000Z",
  updatedAt: "2026-08-31T10:00:00.000Z",
};

function renderPage(
  user: typeof citizen | typeof technician | typeof admin,
  initialEntry: { pathname: string; state?: { from?: "home" } } = {
    pathname: "/incidents/i1",
  },
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <Routes>
          <Route
            path="/incidents/:id"
            element={<IncidentDetailPage user={user} />}
          />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("IncidentDetailPage", () => {
  beforeEach(() => {
    getIncident.mockReset();
    listAssignees.mockReset();
    listCategories.mockReset();
    listClusters.mockReset();
    addClusterMember.mockReset();
    removeClusterMember.mockReset();
    updateIncident.mockReset();
    uploadIncidentAttachment.mockReset();
    listIncidentComments.mockReset();
    createIncidentComment.mockReset();
    navigate.mockReset();
    getIncident.mockResolvedValue(incident);
    listIncidentComments.mockResolvedValue([]);
    createIncidentComment.mockResolvedValue({
      id: "cmt-1",
      incidentId: "i1",
      authorId: "tech-1",
      authorName: "Técnico",
      body: "Nota",
      kind: "GENERAL",
      createdAt: "2026-08-31T11:00:00.000Z",
    });
    listAssignees.mockResolvedValue([
      {
        id: "tech-1",
        email: "tecnico@tecnico.com",
        name: "Técnico",
        role: "TECHNICIAN",
      },
    ]);
    listCategories.mockResolvedValue([
      { id: "cat-1", slug: "lighting", name: "Alumbrado público" },
      { id: "cat-2", slug: "parks", name: "Parques y jardines" },
    ]);
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Baches en Calle Mayor",
        memberCount: 5,
        memberIds: ["i2", "i3", "i4", "i5", "i6"],
        earliestCreatedAt: "2026-09-01T08:00:00.000Z",
        latestCreatedAt: "2026-09-04T07:50:00.000Z",
        members: [],
        createdAt: "2026-09-07T10:00:00.000Z",
        updatedAt: "2026-09-07T10:00:00.000Z",
      },
    ]);
    addClusterMember.mockResolvedValue({
      id: "c1",
      summary: "Baches en Calle Mayor",
      memberCount: 6,
      memberIds: ["i1", "i2", "i3", "i4", "i5", "i6"],
      earliestCreatedAt: "2026-09-01T08:00:00.000Z",
      latestCreatedAt: "2026-09-04T07:50:00.000Z",
      members: [{ id: "i1", title: "Farola rota", address: "Plaza 1", status: "OPEN", createdAt: incident.createdAt }],
      createdAt: "2026-09-07T10:00:00.000Z",
      updatedAt: "2026-09-07T10:00:00.000Z",
    });
    removeClusterMember.mockResolvedValue({
      id: "c1",
      summary: "Baches en Calle Mayor",
      memberCount: 5,
      memberIds: ["i2", "i3", "i4", "i5", "i6"],
      earliestCreatedAt: "2026-09-01T08:00:00.000Z",
      latestCreatedAt: "2026-09-04T07:50:00.000Z",
      members: [],
      createdAt: "2026-09-07T10:00:00.000Z",
      updatedAt: "2026-09-07T10:00:00.000Z",
    });
    updateIncident.mockResolvedValue({
      ...incident,
      status: "IN_PROGRESS",
      assigneeId: "tech-1",
      updatedAt: "2026-08-31T10:05:00.000Z",
    });
    uploadIncidentAttachment.mockResolvedValue({
      id: "a1",
      fileName: "photo.jpg",
      mimeType: "image/jpeg",
      url: "/api/incidents/i1/attachments/a1",
    });
  });

  it("lets technicians self-assign incidents", async () => {
    const user = userEvent.setup();
    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Asignarme la incidencia"),
      "tech-1",
    );
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        assigneeId: "tech-1",
      });
    });
    expect(
      screen.getByRole("status", { name: "Incidencia actualizada correctamente" }),
    ).toBeInTheDocument();
    expect(navigate).toHaveBeenCalledWith(-1);
  });

  it("lets assigned technicians mark incidents as resolved", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "IN_PROGRESS",
    });
    updateIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "RESOLVED",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Estado"), "RESOLVED");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        status: "RESOLVED",
        priority: "MEDIUM",
        assigneeId: "tech-1",
      });
    });
  });

  it("lets assigned technicians change priority", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "IN_PROGRESS",
      priority: "LOW",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.getByLabelText("Prioridad")).toHaveValue("LOW");

    await user.selectOptions(screen.getByLabelText("Prioridad"), "HIGH");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        status: "IN_PROGRESS",
        priority: "HIGH",
        assigneeId: "tech-1",
      });
    });
  });

  it("hides priority from citizens", async () => {
    getIncident.mockResolvedValue({
      id: "i1",
      title: "Farola rota",
      description: "No enciende",
      address: "Plaza 1",
      latitude: null,
      longitude: null,
      status: "OPEN" as const,
      categoryId: "cat-1",
      categoryName: "Alumbrado público",
      reporterId: "citizen-1",
      assigneeId: null,
      assigneeName: null,
      attachments: [],
      createdAt: "2026-08-31T10:00:00.000Z",
      updatedAt: "2026-08-31T10:00:00.000Z",
    });

    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByText("Media")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Prioridad")).not.toBeInTheDocument();
  });

  it("hides resolve option while incident is still open", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "OPEN",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.getByLabelText("Estado")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Resuelta" })).not.toBeInTheDocument();
  });

  it("hides manage form when incident is assigned to another technician", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-2",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Guardar cambios" }),
    ).not.toBeInTheDocument();
  });

  it("hides manage form for technician when incident is closed", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "CLOSED",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Guardar cambios" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Estado")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Prioridad")).not.toBeInTheDocument();
  });

  it("lets citizens upload attachments on their incidents", async () => {
    const user = userEvent.setup();
    getIncident
      .mockResolvedValueOnce(incident)
      .mockResolvedValueOnce({
        ...incident,
        attachments: [
          {
            id: "a1",
            fileName: "photo.jpg",
            mimeType: "image/jpeg",
            url: "/api/incidents/i1/attachments/a1",
          },
        ],
      });

    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();

    const fileInput = screen.getByLabelText("Foto");
    const file = new File(["fake"], "photo.jpg", { type: "image/jpeg" });
    await user.upload(fileInput, file);
    await user.click(screen.getByRole("button", { name: "Subir foto" }));

    await waitFor(() => {
      expect(uploadIncidentAttachment).toHaveBeenCalledWith("i1", file);
    });
    expect(getIncident).toHaveBeenCalledTimes(2);
  });

  it("hides upload form for citizen when incident is closed", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      status: "CLOSED",
      attachments: [
        {
          id: "a1",
          fileName: "photo.jpg",
          mimeType: "image/jpeg",
          url: "/api/incidents/i1/attachments/a1",
        },
      ],
    });

    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.getByText("photo.jpg")).toBeInTheDocument();
    expect(screen.queryByLabelText("Foto")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Subir foto" }),
    ).not.toBeInTheDocument();
  });

  it("links back to home for citizens", async () => {
    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /volver al inicio/i }),
    ).toHaveAttribute("href", "/");
  });

  it("links back to home for technicians", async () => {
    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /volver al inicio/i }),
    ).toHaveAttribute("href", "/");
  });

  it("links back to home for admins", async () => {
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /volver al inicio/i }),
    ).toHaveAttribute("href", "/");
  });

  it("hides upload form for technicians", async () => {
    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByLabelText("Foto")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Subir foto" }),
    ).not.toBeInTheDocument();
  });

  it("lets admins change incident category", async () => {
    const user = userEvent.setup();
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();

    const categorySelect = screen.getByLabelText("Categoría");
    expect(categorySelect).toHaveValue("cat-1");

    await user.selectOptions(categorySelect, "cat-2");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        status: "OPEN",
        priority: "MEDIUM",
        assigneeId: null,
        categoryId: "cat-2",
      });
    });
  });

  it("hides category selector for technicians", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "IN_PROGRESS",
    });

    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByLabelText("Categoría")).not.toBeInTheDocument();
    expect(listCategories).not.toHaveBeenCalled();
  });

  it("lets admins add an open incident to a cluster from the detail page", async () => {
    const user = userEvent.setup();
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(await screen.findByLabelText("Añadir a un grupo")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Añadir a un grupo"),
      "c1",
    );
    await user.click(screen.getByRole("button", { name: "Añadir al grupo" }));

    await waitFor(() => {
      expect(addClusterMember).toHaveBeenCalledWith("c1", "i1");
    });
  });

  it("lets admins remove an incident from a cluster on the detail page", async () => {
    const user = userEvent.setup();
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Baches en Calle Mayor",
        memberCount: 5,
        memberIds: ["i1", "i2", "i3", "i4", "i5"],
        earliestCreatedAt: "2026-09-01T08:00:00.000Z",
        latestCreatedAt: "2026-09-04T07:50:00.000Z",
        members: [
          {
            id: "i1",
            title: "Farola rota",
            address: "Plaza 1",
            status: "OPEN",
            createdAt: incident.createdAt,
          },
        ],
        createdAt: "2026-09-07T10:00:00.000Z",
        updatedAt: "2026-09-07T10:00:00.000Z",
      },
    ]);
    renderPage(admin);

    expect(await screen.findByText("Baches en Calle Mayor")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quitar del grupo" }));

    await waitFor(() => {
      expect(removeClusterMember).toHaveBeenCalledWith("c1", "i1");
    });
  });

  it("asks how to close when the incident belongs to a cluster", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
    });
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Baches en Calle Mayor",
        memberCount: 0,
        memberIds: ["i1", "i2"],
        earliestCreatedAt: null,
        latestCreatedAt: null,
        members: [],
        createdAt: "2026-09-07T10:00:00.000Z",
        updatedAt: "2026-09-07T10:00:00.000Z",
      },
    ]);
    updateIncident.mockResolvedValue({
      ...incident,
      status: "CLOSED",
    });
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "CLOSED");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(
      await screen.findByRole("dialog", {
        name: /esta incidencia pertenece a un grupo/i,
      }),
    ).toBeInTheDocument();
    expect(updateIncident).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Solo esta" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith(
        "i1",
        expect.objectContaining({
          status: "CLOSED",
          closeCluster: false,
        }),
      );
    });
  });

  it("closes the whole cluster from the dialog", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
    });
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Baches en Calle Mayor",
        memberCount: 0,
        memberIds: ["i1"],
        earliestCreatedAt: null,
        latestCreatedAt: null,
        members: [],
        createdAt: "2026-09-07T10:00:00.000Z",
        updatedAt: "2026-09-07T10:00:00.000Z",
      },
    ]);
    updateIncident.mockResolvedValue({
      ...incident,
      status: "CLOSED",
    });
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "CLOSED");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await user.click(screen.getByRole("button", { name: "Todo el grupo" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith(
        "i1",
        expect.objectContaining({
          status: "CLOSED",
          closeCluster: true,
        }),
      );
    });
  });

  it("cancels the close-cluster dialog without calling the API", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
    });
    listClusters.mockResolvedValue([
      {
        id: "c1",
        summary: "Baches en Calle Mayor",
        memberCount: 0,
        memberIds: ["i1"],
        earliestCreatedAt: null,
        latestCreatedAt: null,
        members: [],
        createdAt: "2026-09-07T10:00:00.000Z",
        updatedAt: "2026-09-07T10:00:00.000Z",
      },
    ]);
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "CLOSED");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(updateIncident).not.toHaveBeenCalled();
  });

  it("does not show the close-cluster dialog when the incident is not in a cluster", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
    });
    updateIncident.mockResolvedValue({
      ...incident,
      status: "CLOSED",
    });
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "CLOSED");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith(
        "i1",
        expect.objectContaining({ status: "CLOSED" }),
      );
    });
    expect(updateIncident.mock.calls[0]?.[1]).not.toHaveProperty("closeCluster");
  });

  it("hides cluster join controls for technicians", async () => {
    renderPage(technician);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByLabelText("Añadir a un grupo")).not.toBeInTheDocument();
    expect(listClusters).not.toHaveBeenCalled();
  });

  it("hides cluster join select for resolved incidents", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
    });
    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(
      await screen.findByText(
        "Solo se pueden añadir incidencias abiertas o en curso a un grupo.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Añadir a un grupo")).not.toBeInTheDocument();
  });

  it("shows the map for citizens without raw coordinates", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      latitude: 42.687,
      longitude: -2.945,
    });
    renderPage(citizen);

    expect(await screen.findByTestId("incident-map")).toBeInTheDocument();
    expect(screen.getByText("Ubicación")).toBeInTheDocument();
    expect(screen.queryByText("Coordenadas")).not.toBeInTheDocument();
    expect(screen.queryByText("42.687, -2.945")).not.toBeInTheDocument();
  });

  it("shows raw coordinates for staff when the incident has them", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      latitude: 42.687,
      longitude: -2.945,
    });
    renderPage(technician);

    expect(await screen.findByText("Coordenadas")).toBeInTheDocument();
    expect(screen.getByText("42.687, -2.945")).toBeInTheDocument();
    expect(screen.getByTestId("incident-map")).toBeInTheDocument();
  });

  it("hides the map when the incident has no coordinates", async () => {
    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByTestId("incident-map")).not.toBeInTheDocument();
    expect(screen.queryByText("Ubicación")).not.toBeInTheDocument();
  });

  it("hides comments section for citizens", async () => {
    renderPage(citizen);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    expect(screen.queryByText("Comentarios")).not.toBeInTheDocument();
    expect(listIncidentComments).not.toHaveBeenCalled();
  });

  it("hides comment form on closed incidents but still shows history", async () => {
    getIncident.mockResolvedValue({
      ...incident,
      status: "CLOSED",
      assigneeId: "tech-1",
    });
    listIncidentComments.mockResolvedValue([
      {
        id: "cmt-1",
        incidentId: "i1",
        authorId: "admin-1",
        authorName: "Admin",
        body: "Histórico previo",
        kind: "GENERAL",
        createdAt: "2026-08-31T11:00:00.000Z",
      },
    ]);

    renderPage(admin);

    expect(await screen.findByText("Comentarios")).toBeInTheDocument();
    expect(await screen.findByText("Histórico previo")).toBeInTheDocument();
    expect(
      screen.getByText("No se pueden añadir comentarios en incidencias cerradas."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Añadir comentario" }),
    ).not.toBeInTheDocument();
  });

  it("shows comments for staff and lets them add one", async () => {
    const user = userEvent.setup();
    listIncidentComments.mockResolvedValue([
      {
        id: "cmt-1",
        incidentId: "i1",
        authorId: "admin-1",
        authorName: "Admin",
        body: "Revisar de nuevo",
        kind: "RETURN",
        createdAt: "2026-08-31T11:00:00.000Z",
      },
    ]);
    getIncident.mockResolvedValue({
      ...incident,
      assigneeId: "tech-1",
      status: "IN_PROGRESS",
    });

    renderPage(technician);

    expect(await screen.findByText("Comentarios")).toBeInTheDocument();
    expect(await screen.findByText("Revisar de nuevo")).toBeInTheDocument();
    expect(screen.getByText("Devolución")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/nuevo comentario/i), "Hecho");
    await user.click(screen.getByRole("button", { name: "Añadir comentario" }));

    await waitFor(() => {
      expect(createIncidentComment).toHaveBeenCalledWith("i1", "Hecho");
    });
  });

  it("requires return comment when admin returns a resolved assigned incident", async () => {
    const user = userEvent.setup();
    getIncident.mockResolvedValue({
      ...incident,
      status: "RESOLVED",
      assigneeId: "tech-1",
      assigneeName: "Técnico",
    });
    updateIncident.mockResolvedValue({
      ...incident,
      status: "IN_PROGRESS",
      assigneeId: "tech-1",
    });

    renderPage(admin);

    expect(await screen.findByText("Farola rota")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Estado"), "IN_PROGRESS");

    expect(
      await screen.findByLabelText(/motivo de devolución/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/motivo de devolución/i),
      "No está resuelta",
    );
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(updateIncident).toHaveBeenCalledWith("i1", {
        status: "IN_PROGRESS",
        priority: "MEDIUM",
        assigneeId: "tech-1",
        categoryId: "cat-1",
        returnComment: "No está resuelta",
      });
    });
  });
});
