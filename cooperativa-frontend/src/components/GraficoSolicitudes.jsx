import { useMemo, useState } from "react";

const NOMBRES_MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function fechaSolicitud(solicitud) {
  // El backend entrega LocalDateTime; comparar la parte de fecha evita cambios por zona horaria.
  return String(solicitud?.fechaSolicitud || "").slice(0, 10);
}

function fechaLegible(fecha) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Intl.DateTimeFormat("es-EC", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(anio, mes - 1, dia));
}

export default function GraficoSolicitudes({ solicitudes = [], anio = new Date().getFullYear(), id }) {
  const [fechaSeleccionada, setFechaSeleccionada] = useState("");
  const solicitudesDelDia = useMemo(() => solicitudes
    .filter((solicitud) => fechaSolicitud(solicitud) === fechaSeleccionada)
    .sort((a, b) => String(b.fechaSolicitud).localeCompare(String(a.fechaSolicitud))),
  [solicitudes, fechaSeleccionada]);

  const meses = useMemo(() => NOMBRES_MESES.map((mes, indice) => ({
    mes,
    cantidad: solicitudes.filter((solicitud) => fechaSolicitud(solicitud).startsWith(`${anio}-${String(indice + 1).padStart(2, "0")}-`)).length,
  })), [solicitudes, anio]);

  const maximo = Math.max(1, ...meses.map((item) => item.cantidad));
  const titulo = fechaSeleccionada
    ? `Solicitudes del ${fechaLegible(fechaSeleccionada)}`
    : `Solicitudes por mes - ${anio}`;

  return (
    <div className="solicitudes-grafico">
      <div className="solicitudes-grafico-encabezado">
        <div>
          <h2>{titulo}</h2>
          <p>{fechaSeleccionada
            ? "Solicitudes registradas en la fecha seleccionada."
            : `Distribución mensual de solicitudes registradas durante ${anio}.`}</p>
        </div>
        <div className="solicitudes-grafico-filtro">
          <label htmlFor={`${id}-fecha`}>Buscar por fecha</label>
          <div className="solicitudes-grafico-acciones">
            <input id={`${id}-fecha`} type="date" value={fechaSeleccionada}
              onChange={(event) => setFechaSeleccionada(event.target.value)} />
            {fechaSeleccionada && (
              <button type="button" className="btn btn-gray" onClick={() => setFechaSeleccionada("")}>Ver año</button>
            )}
          </div>
        </div>
      </div>

      {fechaSeleccionada ? (
        <>
          <div className="solicitudes-grafico-total" role="status">
            <strong>{solicitudesDelDia.length}</strong>
            <span>{solicitudesDelDia.length === 1 ? "solicitud registrada" : "solicitudes registradas"}</span>
          </div>
          {solicitudesDelDia.length > 0 ? (
            <div className="dashboard-table-scroll">
              <table className="table">
                <thead><tr><th>Solicitud</th><th>Cliente</th><th>Tipo de crédito</th><th>Estado</th><th>Hora</th></tr></thead>
                <tbody>{solicitudesDelDia.map((solicitud) => (
                  <tr key={solicitud.id}>
                    <td><strong>{solicitud.codigoSolicitud || "-"}</strong></td>
                    <td>{[solicitud.cliente?.nombres, solicitud.cliente?.apellidos].filter(Boolean).join(" ") || "-"}</td>
                    <td>{solicitud.tipoCredito || "-"}</td>
                    <td>{solicitud.estado || "-"}</td>
                    <td>{String(solicitud.fechaSolicitud || "").slice(11, 16) || "-"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="dashboard-empty">No hay solicitudes registradas en esta fecha.</p>}
        </>
      ) : (
        <div className="solicitudes-grafico-scroll">
          <div className="bar-chart" role="img" aria-label={`Gráfico de solicitudes por mes de ${anio}`}>
            {meses.map((item) => (
              <div className="bar" key={item.mes}
                style={{ height: `${Math.max(10, (item.cantidad / maximo) * 220)}px` }}
                title={`${item.mes}: ${item.cantidad} solicitudes`}>
                <small>{item.cantidad}</small><span>{item.mes}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
