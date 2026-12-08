import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Layout from "../components/Layout";
import FiltroCedula from "../components/FiltroCedula";
import ResumenBuroCredito from "../components/ResumenBuroCredito";
import { documentoVigente } from "../utils/vigenciaDocumento";
import {
  obtenerSolicitudes,
  obtenerDocumentosPorSolicitud,
  obtenerEvaluacionesPorSolicitud,
  verificarDocumentacion,
  crearEvaluacion,
  aprobarSolicitud,
  rechazarSolicitud
} from "../services/api";

export default function EvaluacionRiesgo() {
  // =========================================================
  // USUARIO Y PERMISOS
  // =========================================================
  let usuario = null;

  try {
    const usuarioGuardado =
      sessionStorage.getItem("usuario");

    if (usuarioGuardado) {
      usuario = JSON.parse(usuarioGuardado);
    }
  } catch (error) {
    console.error(
      "Error al obtener usuario:",
      error
    );
  }

  const puedeEvaluar =
    usuario?.rol === "ADMIN" ||
    usuario?.rol === "ANALISTA";

  const puedeTomarDecision =
    usuario?.rol === "ADMIN" ||
    usuario?.rol === "ANALISTA";

  const esGerencia =
    usuario?.rol === "GERENCIA";

  // =========================================================
  // ESTADOS
  // =========================================================
  const [solicitudes, setSolicitudes] =
    useState([]);
  const [cedulaSolicitud, setCedulaSolicitud] = useState("");

  const [
    solicitudSeleccionada,
    setSolicitudSeleccionada
  ] = useState(null);
  const solicitudesParaSeleccion = solicitudes.filter((solicitud) =>
    String(solicitud.cliente?.cedula || "").includes(cedulaSolicitud) ||
    solicitud.id === solicitudSeleccionada?.id);

  const [documentos, setDocumentos] =
    useState([]);

  const [
    documentacionCompleta,
    setDocumentacionCompleta
  ] = useState(false);

  const [evaluacion, setEvaluacion] =
    useState(null);
  const [resultadoAmpliado, setResultadoAmpliado] = useState(false);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState("");
  const botonAmpliarRef = useRef(null);
  const botonDescargarRef = useRef(null);
  const botonCerrarRef = useRef(null);

  useEffect(() => {
    if (!resultadoAmpliado) return;

    const desbordamientoAnterior = document.body.style.overflow;
    const botonQueAbrio = botonAmpliarRef.current;
    document.body.style.overflow = "hidden";
    botonCerrarRef.current?.focus();

    const cerrarConEscape = (event) => {
      if (event.key === "Escape") setResultadoAmpliado(false);
      if (event.key === "Tab") {
        const primero = botonDescargarRef.current;
        const ultimo = botonCerrarRef.current;
        if (event.shiftKey && document.activeElement === primero) {
          event.preventDefault();
          ultimo?.focus();
        } else if (!event.shiftKey && document.activeElement === ultimo) {
          event.preventDefault();
          primero?.focus();
        }
      }
    };
    window.addEventListener("keydown", cerrarConEscape);

    return () => {
      document.body.style.overflow = desbordamientoAnterior;
      window.removeEventListener("keydown", cerrarConEscape);
      botonQueAbrio?.focus();
    };
  }, [resultadoAmpliado]);

  const [cargando, setCargando] =
    useState(false);

  const [generando, setGenerando] =
    useState(false);


  // =========================================================
  // DECISIÓN DEL ANALISTA
  // =========================================================
  const [
    modalDecision,
    setModalDecision
  ] = useState(false);

  const [
    observacionDecision,
    setObservacionDecision
  ] = useState("");

  const [
    guardandoDecision,
    setGuardandoDecision
  ] = useState(false);

  // =========================================================
  // DOCUMENTOS OBLIGATORIOS
  // =========================================================
  const documentosActuales = [
    "Cédula",
    "Certificado de votación",
    "Respaldo de ingresos o ventas"
  ];
  const documentosAnteriores = [
    "Identificación",
    "Ingresos",
    "General"
  ];

  // =========================================================
  // CARGAR SOLICITUDES
  // =========================================================
  useEffect(() => {
    cargarSolicitudes();
  }, []);

  const cargarSolicitudes = async () => {
    try {
      const datos =
        await obtenerSolicitudes();

      setSolicitudes(datos);
    } catch (error) {
      console.error(
        "Error al cargar solicitudes:",
        error
      );

      alert(
        "No se pudieron cargar las solicitudes."
      );
    }
  };

  // =========================================================
  // SELECCIONAR SOLICITUD
  // =========================================================
  const seleccionarSolicitud =
    async (e) => {
      setResultadoAmpliado(false);
      const id =
        e.target.value;


      if (!id) {
        setSolicitudSeleccionada(null);
        setDocumentos([]);
        setDocumentacionCompleta(false);
        setEvaluacion(null);
        return;
      }

      const solicitud =
        solicitudes.find(
          (item) =>
            String(item.id) ===
            String(id)
        );

      if (!solicitud) {
        return;
      }

      setSolicitudSeleccionada(
        solicitud
      );

      await cargarInformacionSolicitud(
        solicitud.id
      );
    };


  // =========================================================
  // CARGAR INFORMACIÓN DE LA SOLICITUD
  // =========================================================
  const cargarInformacionSolicitud =
    async (solicitudId) => {
      try {
        setCargando(true);

        const [
          documentosRespuesta,
          estadoDocumentacion,
          evaluacionesRespuesta
        ] = await Promise.all([
          obtenerDocumentosPorSolicitud(
            solicitudId
          ),
          verificarDocumentacion(
            solicitudId
          ),
          obtenerEvaluacionesPorSolicitud(
            solicitudId
          )
        ]);

        setDocumentos(
          documentosRespuesta
        );

        setDocumentacionCompleta(
          estadoDocumentacion.completa
        );

        /*
         * Si existen evaluaciones anteriores,
         * mostramos la más reciente.
         */
        if (
          evaluacionesRespuesta &&
          evaluacionesRespuesta.length > 0
        ) {
          setEvaluacion(
            evaluacionesRespuesta[
              evaluacionesRespuesta.length - 1
            ]
          );
        } else {
          setEvaluacion(null);
        }
      } catch (error) {
        console.error(
          "Error al cargar información:",
          error
        );

        setDocumentos([]);
        setDocumentacionCompleta(false);
        setEvaluacion(null);
      } finally {
        setCargando(false);
      }
    };

  // =========================================================
  // GENERAR EVALUACIÓN CON IA
  // =========================================================
  const generarEvaluacion = async () => {
    /*
     * GERENCIA no puede ejecutar
     * evaluaciones nuevas.
     *
     * Esta validación complementa
     * la seguridad del backend.
     */
    if (!puedeEvaluar) {
      alert(
        "No tiene permisos para ejecutar evaluaciones de riesgo."
      );
      return;
    }

    if (!solicitudSeleccionada) {
      alert(
        "Seleccione una solicitud."
      );
      return;
    }

    if (!documentacionCompleta) {
      alert(
        "La solicitud no tiene la documentación completa."
      );
      return;
    }

    /*
     * Evitamos generar otra evaluación
     * desde el frontend si ya existe una.
     */
    if (evaluacion) {
      alert(
        "Esta solicitud ya cuenta con una evaluación de riesgo."
      );
      return;
    }

    try {
      setGenerando(true);

      /*
       * Esta llamada ejecuta:
       *
       * React
       *   ↓
       * Spring Boot
       *   ↓
       * FastAPI
       *   ↓
       * Random Forest
       *   ↓
       * Spring Boot
       *   ↓
       * Oracle
       */
      const nuevaEvaluacion =
        await crearEvaluacion(
          solicitudSeleccionada.id
        );

      setEvaluacion(
        nuevaEvaluacion
      );

      /*
       * Actualizamos la información de la
       * solicitud porque el backend puede
       * haber cambiado el estado a
       * "En evaluación".
       */
      try {
        const solicitudesActualizadas =
          await obtenerSolicitudes();

        setSolicitudes(
          solicitudesActualizadas
        );

        const solicitudActualizada =
          solicitudesActualizadas.find(
            (solicitud) =>
              solicitud.id ===
              solicitudSeleccionada.id
          );

        if (solicitudActualizada) {
          setSolicitudSeleccionada(
            solicitudActualizada
          );
        }
      } catch (errorActualizacion) {
        console.error(
          "No se pudo refrescar la solicitud:",
          errorActualizacion
        );
      }

      alert(
        "Evaluación de riesgo completada correctamente."
      );
    } catch (error) {
      console.error(
        "Error al realizar evaluación:",
        error
      );

      alert(
        error.message ||
        "No se pudo realizar la evaluación de riesgo."
      );
    } finally {
      setGenerando(false);
    }
  };

  // =========================================================
  // DECISIÓN FINAL DEL ANALISTA
  // =========================================================
  const tieneDecisionFinal = () => {
    const estado =
      solicitudSeleccionada
        ?.estado
        ?.toLowerCase();

    return (
      estado === "aprobado" ||
      estado === "rechazado"
    );
  };

  const abrirModalDecision = () => {
    /*
     * GERENCIA no puede aprobar
     * ni rechazar créditos.
     */
    if (!puedeTomarDecision) {
      alert(
        "No tiene permisos para registrar la decisión final del crédito."
      );
      return;
    }

    if (
      !solicitudSeleccionada ||
      !evaluacion
    ) {
      alert(
        "La solicitud debe contar con una evaluación de riesgo antes de registrar una decisión."
      );
      return;
    }

    if (
      evaluacion.estado
        ?.toLowerCase() !==
      "completada"
    ) {
      alert(
        "La evaluación de riesgo todavía no está completada."
      );
      return;
    }

    if (tieneDecisionFinal()) {
      alert(
        "Esta solicitud ya cuenta con una decisión final."
      );
      return;
    }

    setObservacionDecision(
      solicitudSeleccionada
        .observacionDecision || ""
    );

    setModalDecision(true);
  };

  const cerrarModalDecision = () => {
    if (guardandoDecision) {
      return;
    }

    setModalDecision(false);
    setObservacionDecision("");
  };

  const registrarDecision =
    async (decision) => {
      /*
       * Segunda protección en frontend.
       */
      if (!puedeTomarDecision) {
        alert(
          "No tiene permisos para aprobar o rechazar créditos."
        );
        return;
      }

      if (!solicitudSeleccionada) {
        return;
      }

      if (tieneDecisionFinal()) {
        alert(
          "Esta solicitud ya cuenta con una decisión final."
        );

        setModalDecision(false);
        return;
      }

      const observacion =
        observacionDecision.trim();

      if (!observacion) {
        alert(
          "Debe ingresar una observación o justificación para registrar la decisión."
        );
        return;
      }

      if (observacion.length < 5) {
        alert(
          "La observación debe contener al menos 5 caracteres."
        );
        return;
      }

      try {
        setGuardandoDecision(true);

        let solicitudActualizada;

        if (decision === "aprobar") {
          solicitudActualizada =
            await aprobarSolicitud(
              solicitudSeleccionada.id,
              observacion
            );
        } else {
          solicitudActualizada =
            await rechazarSolicitud(
              solicitudSeleccionada.id,
              observacion
            );
        }

        setSolicitudSeleccionada(
          solicitudActualizada
        );

        setSolicitudes(
          (anteriores) =>
            anteriores.map(
              (solicitud) =>
                solicitud.id ===
                solicitudActualizada.id
                  ? solicitudActualizada
                  : solicitud
            )
        );

        setModalDecision(false);
        setObservacionDecision("");

        alert(
          decision === "aprobar"
            ? "Crédito aprobado y decisión registrada correctamente."
            : "Crédito rechazado y decisión registrada correctamente."
        );
      } catch (error) {
        console.error(
          "Error al registrar decisión:",
          error
        );

        alert(
          error.message ||
          "No se pudo registrar la decisión del analista."
        );
      } finally {
        setGuardandoDecision(false);
      }
    };

  // =========================================================
  // INFORMACIÓN DE DOCUMENTOS
  // =========================================================
  const tiposCargados = new Set(
    documentos.filter(documentoVigente).map((documento) =>
      String(documento.tipoDocumento || "").trim().toLocaleLowerCase("es")
    )
  );

  const documentoCargado = (tipo) => {
    const coincide = (nombre) => tiposCargados.has(nombre.toLocaleLowerCase("es"));
    if (coincide(tipo)) return true;
    if (tipo === "Cédula") return coincide("Identificación");
    if (tipo === "Respaldo de ingresos o ventas") return coincide("Ingresos");
    return false;
  };

  const documentoVencido = (tipo) => {
    const equivalentes = tipo === "Cédula"
      ? [tipo, "Identificación"]
      : tipo === "Respaldo de ingresos o ventas"
        ? [tipo, "Ingresos"]
        : [tipo];
    return !documentoCargado(tipo) && documentos.some((documento) =>
      equivalentes.some((nombre) =>
        String(documento.tipoDocumento || "").toLocaleLowerCase("es") === nombre.toLocaleLowerCase("es")));
  };

  // Las solicitudes completas con el esquema antiguo muestran sus nombres reales.
  const esquemaAnteriorCompleto = documentosAnteriores.every(documentoCargado);
  const esquemaActualCompleto = documentosActuales.every(documentoCargado);
  const documentosObligatorios = esquemaAnteriorCompleto && !esquemaActualCompleto
    ? documentosAnteriores
    : documentosActuales;

  const documentosFaltantes = documentosObligatorios.filter(
    (tipo) => !documentoCargado(tipo)
  );

  const cantidadDocumentosCompletos =
    documentosObligatorios.length -
    documentosFaltantes.length;

  // =========================================================
  // FORMATEAR DINERO
  // =========================================================
  const formatearDinero = (valor) => {
    const numero =
      Number(valor || 0);

    return new Intl.NumberFormat(
      "es-EC",
      {
        style: "currency",
        currency: "USD"
      }
    ).format(numero);
  };

  // =========================================================
  // FORMATEAR PORCENTAJE
  // =========================================================
  const formatearPorcentaje = (valor) => {
    if (
      valor === null ||
      valor === undefined
    ) {
      return "Pendiente";
    }

    return `${Number(valor).toLocaleString(
      "es-EC",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    )}%`;
  };

  // =========================================================
  // FORMATEAR FECHA
  // =========================================================
  const formatearFecha = (fecha) => {
    if (!fecha) {
      return "Pendiente";
    }

    return new Date(
      fecha
    ).toLocaleString(
      "es-EC"
    );
  };

  // =========================================================
  // NOMBRE DEL CLIENTE
  // =========================================================
  const obtenerNombreCliente = () => {
    const cliente =
      solicitudSeleccionada?.cliente;

    if (!cliente) {
      return "-";
    }

    return `${cliente.nombres || ""} ${
      cliente.apellidos || ""
    }`.trim();
  };

  // =========================================================
  // VALORES DE LA EVALUACIÓN
  // =========================================================
  const scoreIa =
    evaluacion?.scoreIa ??
    "Pendiente";

  const probabilidadMora =
    evaluacion?.probabilidadMora != null
      ? formatearPorcentaje(
          evaluacion.probabilidadMora
        )
      : "Pendiente";

  const nivelRiesgo =
    evaluacion?.nivelRiesgo ??
    "Pendiente";
  const nivelNormalizado = String(nivelRiesgo).trim().toLowerCase();
  const bordeNivelRiesgo = nivelNormalizado === "alto"
    ? "red-left"
    : nivelNormalizado === "medio" ? "yellow-left" : "";

  const recomendacion =
    evaluacion?.recomendacion ??
    "Pendiente";

  const descargarPdf = async () => {
    if (!solicitudSeleccionada || !evaluacion) return;
    setDescargandoPdf(true);
    setErrorDescarga("");
    try {
      const { descargarReporteEvaluacionPdf } = await import("../utils/reporteEvaluacionPdf");
      descargarReporteEvaluacionPdf({
        solicitud: solicitudSeleccionada,
        evaluacion,
        documentos
      });
    } catch (error) {
      console.error("No se pudo generar el PDF de la evaluación:", error);
      setErrorDescarga("No se pudo generar el PDF. Inténtelo de nuevo.");
    } finally {
      setDescargandoPdf(false);
    }
  };

  // =========================================================
  // RETURN
  // =========================================================
  return (
    <Layout title="Evaluación de Riesgo Crediticio">
      {/* =====================================================
          SELECCIONAR SOLICITUD
      ===================================================== */}
      <section className="panel">
        <h2 className="section-title">
          Seleccionar solicitud
        </h2>

        <div className="form-grid">
          <div className="form-group full">
            <FiltroCedula id="buscar-cedula-evaluacion" valor={cedulaSolicitud}
              alCambiar={setCedulaSolicitud} encontrados={solicitudesParaSeleccion.length}
              total={solicitudes.length} />
            <label>
              Solicitud de crédito
            </label>

            <select
              value={
                solicitudSeleccionada
                  ?.id || ""
              }
              onChange={
                seleccionarSolicitud
              }
            >
              <option value="">
                Seleccione una solicitud
              </option>

              {solicitudesParaSeleccion.map(
                (solicitud) => (
                  <option
                    key={solicitud.id}
                    value={solicitud.id}
                  >
                    {solicitud.codigoSolicitud || "Sin código"}
                    {" - "}
                    {solicitud.cliente?.cedula || "Sin cédula"}
                    {" - "}
                    {solicitud.cliente
                      ? `${solicitud.cliente.nombres || ""} ${
                          solicitud.cliente.apellidos || ""
                        }`.trim()
                      : "Sin cliente"}
                    {" - "}
                    {solicitud.tipoCredito ||
                      "Sin tipo"}
                  </option>
                )
              )}
            </select>
          </div>
        </div>
      </section>

      {solicitudSeleccionada && !cargando && evaluacion && (
        <section className="risk-overview" aria-label="Resumen de la evaluación">
          <div>
            <span className="risk-overview-label">Resultado de la evaluación</span>
            <strong>{scoreIa} <small>/ 100</small></strong>
            <span>Score IA</span>
          </div>
          <div className={`risk-overview-level ${nivelNormalizado}`}>
            <span className="risk-overview-label">Nivel de riesgo</span>
            <strong>{nivelRiesgo}</strong>
            <span>Clasificación del modelo</span>
          </div>
          <div>
            <span className="risk-overview-label">Recomendación IA</span>
            <strong>{recomendacion}</strong>
            <span>La decisión final corresponde al analista</span>
          </div>
        </section>
      )}

      {/* =====================================================
          AVISO GERENCIA
      ===================================================== */}
      {esGerencia && (
        <section className="panel">
          <div
            style={{
              padding: "14px 16px",
              background: "#f4f8f5",
              borderLeft: "4px solid #009144",
              borderRadius: "6px"
            }}
          >
            👁️{" "}
            <strong>
              Modo consulta:
            </strong>{" "}
            Gerencia puede consultar la información
            financiera, documentación, resultados de
            inteligencia artificial y decisiones finales
            registradas, pero no puede ejecutar nuevas
            evaluaciones ni aprobar o rechazar créditos.
          </div>
        </section>
      )}

      {/* =====================================================
          SIN SOLICITUD
      ===================================================== */}
      {!solicitudSeleccionada && (
        <section className="panel">
          <div className="risk-empty">
            <div className="risk-empty-icon">
              🤖
            </div>

            <h2>
              Seleccione una solicitud
            </h2>

            <p>
              Seleccione una solicitud de crédito
              para consultar su información y
              realizar la evaluación de riesgo.
            </p>
          </div>
        </section>
      )}

      {/* =====================================================
          CARGANDO
      ===================================================== */}
      {solicitudSeleccionada &&
        cargando && (
          <section className="panel">
            <div className="risk-empty">
              <div className="risk-empty-icon">
                ⏳
              </div>

              <h2>
                Cargando información...
              </h2>
            </div>
          </section>
        )}

      {/* =====================================================
          INFORMACIÓN
      ===================================================== */}
      {solicitudSeleccionada &&
        !cargando && (
          <>
            {/* =================================================
                INFORMACIÓN SOLICITUD
            ================================================= */}
            <section className="panel">
              <h2 className="section-title">
                Información de la solicitud
              </h2>

              <div className="risk-request-header">
                <div>
                  <span>
                    Solicitud
                  </span>

                  <strong>
                    {solicitudSeleccionada.codigoSolicitud || "Sin código"}
                  </strong>
                </div>

                <div>
                  <span>
                    Cliente
                  </span>

                  <strong>
                    {obtenerNombreCliente()}
                  </strong>
                </div>

                <div>
                  <span>
                    Tipo de crédito
                  </span>

                  <strong>
                    {solicitudSeleccionada
                      .tipoCredito || "-"}
                  </strong>
                </div>

                <div>
                  <span>
                    Monto solicitado
                  </span>

                  <strong>
                    {formatearDinero(
                      solicitudSeleccionada.monto
                    )}
                  </strong>
                </div>
              </div>
            </section>

            {/* =================================================
                VALIDACIÓN DOCUMENTAL
            ================================================= */}
            <section className="panel">
              <div className="risk-section-heading">
                <div>
                  <h2 className="section-title">
                    Validación documental
                  </h2>

                  <p>
                    Documentación requerida antes
                    de ejecutar el análisis de riesgo. Los archivos deben tener menos de 6 meses.
                  </p>
                </div>

                <div
                  className={
                    documentacionCompleta
                      ? "risk-doc-status complete"
                      : "risk-doc-status incomplete"
                  }
                >
                  {documentacionCompleta
                    ? "✓ Documentación completa"
                    : "⚠ Documentación pendiente"}
                </div>
              </div>

              <div className="risk-document-grid">
                {documentosObligatorios.map(
                  (tipo) => {
                    const existe = documentoCargado(tipo);

                    return (
                      <div
                        key={tipo}
                        className={
                          existe
                            ? "risk-document-item completed"
                            : "risk-document-item pending"
                        }
                      >
                        <span>
                          {existe ? "✓" : "!"}
                        </span>

                        <div>
                          <strong>
                            {tipo}
                          </strong>

                          <small>
                            {existe
                              ? "Documento cargado"
                              : documentoVencido(tipo)
                                ? "Documento vencido: actualizar"
                                : "Documento pendiente"}
                          </small>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              <div className="risk-document-summary">
                Documentos completos:{" "}

                <strong>
                  {cantidadDocumentosCompletos}
                  /
                  {documentosObligatorios.length}
                </strong>
              </div>

              {!documentacionCompleta && (
                <div className="risk-warning-box">
                  ⚠ Para iniciar la evaluación de
                  riesgo deben cargarse todos los
                  documentos obligatorios desde el
                  módulo de Documentos o actualizarse los que tengan más de 6 meses.
                </div>
              )}
            </section>

            {/* =================================================
                INFORMACIÓN FINANCIERA
            ================================================= */}
            <section className="panel">
              <h2 className="section-title">Central de riesgos y comportamiento de pago</h2>
              {solicitudSeleccionada.consultaBuro ? (
                <ResumenBuroCredito resultado={solicitudSeleccionada.consultaBuro}
                  formatearDinero={formatearDinero} />
              ) : (
                <p className="risk-warning-box">Esta solicitud no tiene una consulta del buró vinculada. Actualícela en Solicitudes antes de evaluarla.</p>
              )}
              <small>Este perfil es información externa de apoyo; el Score IA se calcula con el modelo actual.</small>
            </section>

            <section className="panel">
              <h2 className="section-title">
                Información financiera
              </h2>

              <div className="cards four-cards">
                <MetricCard
                  title="Ingresos mensuales"
                  value={
                    formatearDinero(
                      solicitudSeleccionada
                        .ingresosMensuales
                    )
                  }
                  text="Ingresos registrados en la solicitud."
                />

                <MetricCard
                  title="Egresos mensuales"
                  value={
                    formatearDinero(
                      solicitudSeleccionada
                        .egresosMensuales
                    )
                  }
                  text="Egresos registrados por el solicitante."
                  extra="orange"
                />

                <MetricCard
                  title="Nivel de endeudamiento"
                  value={
                    formatearPorcentaje(
                      solicitudSeleccionada
                        .nivelEndeudamiento
                    )
                  }
                  text="Nivel registrado en la solicitud."
                  extra="yellow"
                />

                <MetricCard
                  title="Capacidad de pago"
                  value={
                    formatearDinero(
                      solicitudSeleccionada
                        .capacidadPago
                    )
                  }
                  text="Capacidad mensual registrada."
                />
              </div>
            </section>

            {/* =================================================
                IA
            ================================================= */}
            <section className="panel">
              <div className="risk-section-heading">
                <div>
                  <h2 className="section-title">
                    🤖 Evaluación mediante Inteligencia Artificial
                  </h2>

                  <p>
                    Resultado del análisis predictivo
                    asociado a esta solicitud.
                  </p>
                </div>

                <span
                  className={`evaluation-state ${
                    evaluacion
                      ? "created"
                      : "waiting"
                  }`}
                >
                  {evaluacion
                    ? evaluacion.estado
                    : "Sin evaluación"}
                </span>
              </div>

              <div className="bureau-grid">
                <InfoItem
                  title="Modelo utilizado"
                  value={
                    evaluacion?.modeloUtilizado ||
                    "Pendiente"
                  }
                />

                <InfoItem
                  title="Estado del análisis"
                  value={
                    evaluacion?.estado ||
                    "No iniciado"
                  }
                  extra="yellow-left"
                />

                <InfoItem
                  title="Documentación"
                  value={
                    documentacionCompleta
                      ? "Validada"
                      : "Incompleta"
                  }
                  extra="orange-left"
                />

                <InfoItem
                  title="Fecha de evaluación"
                  value={
                    formatearFecha(
                      evaluacion
                        ?.fechaEvaluacion
                    )
                  }
                />
              </div>
            </section>

            {/* =================================================
                VARIABLES + RESULTADO IA
            ================================================= */}
            <section className="risk-grid">
              <div className="panel">
                <h2 className="section-title">
                  Variables para el análisis
                </h2>

                <div className="history-list">
                  <History
                    title="Ingresos mensuales"
                  >
                    {formatearDinero(
                      solicitudSeleccionada
                        .ingresosMensuales
                    )}
                  </History>

                  <History
                    title="Egresos mensuales"
                  >
                    {formatearDinero(
                      solicitudSeleccionada
                        .egresosMensuales
                    )}
                  </History>

                  <History
                    title="Nivel de endeudamiento"
                    extra="warning"
                  >
                    {formatearPorcentaje(
                      solicitudSeleccionada
                        .nivelEndeudamiento
                    )}
                  </History>

                  <History
                    title="Capacidad de pago"
                  >
                    {formatearDinero(
                      solicitudSeleccionada
                        .capacidadPago
                    )}
                  </History>

                  <History
                    title="Tipo de crédito"
                  >
                    {solicitudSeleccionada
                      .tipoCredito ||
                      "No registrado"}
                  </History>

                  <History
                    title="Subsegmento de crédito"
                  >
                    {solicitudSeleccionada
                      .subsegmentoCredito ||
                      "No registrado"}
                  </History>

                  <History
                    title="Producto de crédito"
                  >
                    {solicitudSeleccionada
                      .productoCredito ||
                      "No registrado"}
                  </History>

                  <History
                    title="Monto solicitado"
                  >
                    {formatearDinero(
                      solicitudSeleccionada.monto
                    )}
                  </History>

                  <History
                    title="Plazo solicitado"
                  >
                    {solicitudSeleccionada
                      .plazoMeses
                      ? `${solicitudSeleccionada.plazoMeses} meses`
                      : "No registrado"}
                  </History>

                  <History
                    title="Ventas anuales"
                  >
                    {solicitudSeleccionada
                      .ventasAnuales != null
                      ? formatearDinero(
                          solicitudSeleccionada.ventasAnuales
                        )
                      : "No aplica"}
                  </History>

                  <History
                    title="Fuente de pago"
                  >
                    {solicitudSeleccionada
                      .fuentePago ||
                      "No registrada"}
                  </History>

                  <History
                    title="Antigüedad laboral"
                  >
                    {solicitudSeleccionada
                      .antiguedadLaboral ||
                      "No registrada"}
                  </History>
                </div>
              </div>

              {/* ===============================================
                  RESULTADO IA
              =============================================== */}
              <div className="panel">
                <div className="risk-result-heading">
                  <h2 className="section-title">
                    Resultado generado por IA
                  </h2>
                  {evaluacion && (
                    <button
                      type="button"
                      className="risk-expand-button"
                      ref={botonAmpliarRef}
                      onClick={() => {
                        setErrorDescarga("");
                        setResultadoAmpliado(true);
                      }}
                      aria-haspopup="dialog"
                    >
                      <span aria-hidden="true">⤢</span> Ampliar resultado
                    </button>
                  )}
                </div>

                {!evaluacion ? (
                  <div className="risk-no-result">
                    <div>
                      🧠
                    </div>

                    <h3>
                      Aún no existe una evaluación
                    </h3>

                    <p>
                      {puedeEvaluar
                        ? "Cuando la documentación esté completa podrá iniciar el proceso de evaluación."
                        : "Todavía no existe una evaluación de riesgo registrada para esta solicitud."}
                    </p>
                  </div>
                ) : (
                  <ResultadoIA
                    evaluacion={evaluacion}
                    scoreIa={scoreIa}
                    nivelRiesgo={nivelRiesgo}
                    probabilidadMora={probabilidadMora}
                    recomendacion={recomendacion}
                  />
                )}
              </div>
            </section>

            {/* =================================================
                VARIABLES UTILIZADAS REALMENTE POR RANDOM FOREST
            ================================================= */}
            <section className="panel">
              <h2 className="section-title">
                Variables consideradas para el modelo IA
              </h2>

              <p>
                Estas son las variables enviadas al
                microservicio de inteligencia artificial
                para realizar la predicción.
              </p>

              <div className="variables-grid">
                {[
                  "Ingresos mensuales",
                  "Egresos mensuales",
                  "Nivel de endeudamiento",
                  "Capacidad de pago",
                  "Tipo de crédito",
                  "Subsegmento de crédito",
                  "Producto de crédito",
                  "Monto solicitado",
                  "Plazo del crédito",
                  "Ventas anuales",
                  "Fuente de pago",
                  "Antigüedad laboral"
                ].map(
                  (variable) => (
                    <div
                      className="variable"
                      key={variable}
                    >
                      ✔ {variable}
                    </div>
                  )
                )}
              </div>
            </section>

            {/* =================================================
                EXPLICACIÓN
            ================================================= */}
            <section className="panel">
              <h2 className="section-title">
                Explicación de la evaluación
              </h2>

              <div className="explain-box">
                {evaluacion ? (
                  <>
                    <p>
                      <strong>
                        Resultado del modelo:
                      </strong>{" "}

                      {evaluacion.explicacion ||
                        "La evaluación está pendiente de procesamiento."}
                    </p>

                    <p>
                      <strong>
                        Interpretación:
                      </strong>{" "}

                      El resultado generado por el
                      modelo funciona como apoyo para
                      el análisis crediticio. La
                      decisión final corresponde al
                      personal autorizado de la
                      cooperativa.
                    </p>

                    <p>
                      <strong>
                        Modelo utilizado:
                      </strong>{" "}

                      {evaluacion.modeloUtilizado ||
                        "No registrado"}
                    </p>
                  </>
                ) : (
                  <p>
                    {puedeEvaluar
                      ? "Seleccione una solicitud con documentación completa y genere una evaluación para iniciar el proceso de análisis."
                      : "Todavía no existe una evaluación de riesgo registrada para esta solicitud."}
                  </p>
                )}
              </div>
            </section>

            {/* =================================================
                DECISIÓN FINAL
            ================================================= */}
            {evaluacion && (
              <section className="panel">
                <div className="risk-section-heading">
                  <div>
                    <h2 className="section-title">
                      Decisión final del analista
                    </h2>

                    <p>
                      La evaluación de IA funciona como apoyo.
                      La aprobación o rechazo corresponde al
                      personal autorizado.
                    </p>
                  </div>

                  <span
                    className={`evaluation-state ${
                      tieneDecisionFinal()
                        ? "created"
                        : "waiting"
                    }`}
                  >
                    {tieneDecisionFinal()
                      ? solicitudSeleccionada.estado
                      : "Pendiente de decisión"}
                  </span>
                </div>

                {tieneDecisionFinal() ? (
                  /*
                   * TODOS los roles pueden consultar
                   * una decisión que ya fue registrada.
                   */
                  <div className="explain-box">
                    <p>
                      <strong>
                        Decisión:
                      </strong>{" "}

                      {solicitudSeleccionada.estado}
                    </p>

                    <p>
                      <strong>
                        Justificación del analista:
                      </strong>{" "}

                      {solicitudSeleccionada
                        .observacionDecision ||
                        "Sin observación registrada."}
                    </p>

                    <p>
                      <strong>
                        Fecha de decisión:
                      </strong>{" "}

                      {formatearFecha(
                        solicitudSeleccionada
                          .fechaDecision
                      )}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="bureau-grid">
                      <InfoItem
                        title="Score IA"
                        value={
                          evaluacion.scoreIa != null
                            ? `${evaluacion.scoreIa}/100`
                            : "Pendiente"
                        }
                      />

                      <InfoItem
                        title="Probabilidad de mora"
                        value={
                          formatearPorcentaje(
                            evaluacion
                              .probabilidadMora
                          )
                        }
                        extra="yellow-left"
                      />

                      <InfoItem
                        title="Nivel de riesgo"
                        value={
                          evaluacion.nivelRiesgo ||
                          "Pendiente"
                        }
                        extra={bordeNivelRiesgo}
                      />

                      <InfoItem
                        title="Estado de evaluación"
                        value={
                          evaluacion.estado ||
                          "Pendiente"
                        }
                      />
                    </div>

                    <div
                      className="explain-box"
                      style={{
                        marginTop: "20px"
                      }}
                    >
                      <p>
                        <strong>
                          Recomendación de la IA:
                        </strong>{" "}

                        {evaluacion.recomendacion ||
                          "Sin recomendación registrada."}
                      </p>

                      <p>
                        La recomendación del modelo no aprueba ni
                        rechaza automáticamente el crédito. La
                        decisión debe ser registrada por personal
                        autorizado.
                      </p>
                    </div>

                    {/* =========================================
                        BOTÓN SOLO ADMIN / ANALISTA
                    ========================================= */}
                    {puedeTomarDecision ? (
                      <div
                        className="actions"
                        style={{
                          marginTop: "20px"
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-yellow"
                          onClick={
                            abrirModalDecision
                          }
                          disabled={
                            evaluacion.estado
                              ?.toLowerCase() !==
                            "completada"
                          }
                        >
                          Revisar y tomar decisión
                        </button>
                      </div>
                    ) : (
                      <div
                        className="risk-warning-box"
                        style={{
                          marginTop: "20px"
                        }}
                      >
                        👁️ La decisión final se encuentra
                        pendiente. Gerencia puede consultar
                        el resultado de la evaluación, pero
                        no registrar la aprobación o rechazo.
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* =================================================
                ACCIONES
            ================================================= */}
            <section className="panel">
              <h2 className="section-title">
                Acciones de evaluación
              </h2>

              <div className="actions">
                <button
                  type="button"
                  className="btn btn-gray"
                  onClick={() => {
                    setSolicitudSeleccionada(
                      null
                    );

                    setDocumentos([]);
                    setEvaluacion(null);

                    setDocumentacionCompleta(
                      false
                    );
                  }}
                >
                  Cancelar
                </button>

                {/* =============================================
                    INICIAR IA SOLO ADMIN / ANALISTA
                ============================================= */}
                {puedeEvaluar && (
                  <button
                    type="button"
                    className="btn btn-yellow"
                    disabled={
                      !documentacionCompleta ||
                      generando ||
                      Boolean(evaluacion)
                    }
                    onClick={
                      generarEvaluacion
                    }
                  >
                    {generando
                      ? "🧠 Analizando riesgo..."
                      : evaluacion
                        ? "✓ Evaluación completada"
                        : "🤖 Iniciar evaluación"}
                  </button>
                )}

                {/* =============================================
                    GERENCIA
                ============================================= */}
                {esGerencia && (
                  <div
                    style={{
                      padding: "10px 14px",
                      background: "#f4f8f5",
                      borderRadius: "8px",
                      fontSize: "14px"
                    }}
                  >
                    👁️ Modo consulta — ejecución de IA
                    disponible únicamente para usuarios
                    autorizados.
                  </div>
                )}
              </div>
            </section>
          </>
        )}

      {resultadoAmpliado && evaluacion && createPortal(
        <div
          className="risk-result-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setResultadoAmpliado(false);
          }}
        >
          <section
            className="risk-result-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="risk-result-dialog-title"
          >
            <div className="risk-result-dialog-header">
              <div>
                <span className="risk-result-dialog-eyebrow">
                  {solicitudSeleccionada?.codigoSolicitud || "Solicitud de crédito"}
                </span>
                <h2 id="risk-result-dialog-title">Resultado generado por IA</h2>
                <p>Evaluación de {obtenerNombreCliente()}</p>
              </div>
              <div className="risk-result-dialog-actions">
                <button
                  type="button"
                  className="risk-download-button"
                  ref={botonDescargarRef}
                  onClick={descargarPdf}
                  disabled={descargandoPdf}
                >
                  {descargandoPdf ? "Generando PDF..." : "Descargar PDF"}
                </button>
                <button
                  type="button"
                  className="risk-result-close"
                  ref={botonCerrarRef}
                  onClick={() => setResultadoAmpliado(false)}
                  aria-label="Cerrar resultado ampliado"
                >
                  ×
                </button>
              </div>
            </div>
            {errorDescarga && <p className="risk-download-error" role="alert">{errorDescarga}</p>}
            <div className="risk-result-dialog-body">
              <ResultadoIA
                evaluacion={evaluacion}
                scoreIa={scoreIa}
                nivelRiesgo={nivelRiesgo}
                probabilidadMora={probabilidadMora}
                recomendacion={recomendacion}
              />
            </div>
          </section>
        </div>,
        document.body
      )}

      {/* =====================================================
          MODAL - DECISIÓN DEL ANALISTA
          SOLO ADMIN / ANALISTA
      ===================================================== */}
      {modalDecision &&
        puedeTomarDecision &&
        solicitudSeleccionada &&
        evaluacion && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background:
                "rgba(0, 0, 0, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px",
              zIndex: 9999
            }}
            onClick={
              cerrarModalDecision
            }
          >
            <div
              className="panel"
              style={{
                width:
                  "min(760px, 100%)",
                maxHeight: "90vh",
                overflowY: "auto",
                margin: 0
              }}
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <div className="risk-section-heading">
                <div>
                  <span>
                    {solicitudSeleccionada.codigoSolicitud || "Sin código"}
                  </span>

                  <h2 className="section-title">
                    Decisión del analista
                  </h2>
                </div>

                <button
                  type="button"
                  className="btn btn-gray"
                  onClick={
                    cerrarModalDecision
                  }
                  disabled={
                    guardandoDecision
                  }
                >
                  Cerrar
                </button>
              </div>

              <div className="bureau-grid">
                <InfoItem
                  title="Cliente"
                  value={
                    obtenerNombreCliente()
                  }
                />

                <InfoItem
                  title="Score IA"
                  value={
                    evaluacion.scoreIa != null
                      ? `${evaluacion.scoreIa}/100`
                      : "Pendiente"
                  }
                />

                <InfoItem
                  title="Probabilidad de mora"
                  value={
                    formatearPorcentaje(
                      evaluacion
                        .probabilidadMora
                    )
                  }
                  extra="yellow-left"
                />

                <InfoItem
                  title="Nivel de riesgo"
                  value={
                    evaluacion.nivelRiesgo ||
                    "Pendiente"
                  }
                  extra={bordeNivelRiesgo}
                />
              </div>

              <div
                className="explain-box"
                style={{
                  marginTop: "20px"
                }}
              >
                <p>
                  <strong>
                    Recomendación de la IA:
                  </strong>{" "}

                  {evaluacion.recomendacion ||
                    "Sin recomendación registrada."}
                </p>
              </div>

              <div
                className="form-group full"
                style={{
                  marginTop: "20px"
                }}
              >
                <label>
                  Observación / justificación *
                </label>

                <textarea
                  rows="6"
                  maxLength="1500"
                  value={
                    observacionDecision
                  }
                  onChange={(event) =>
                    setObservacionDecision(
                      event.target.value
                    )
                  }
                  placeholder="Explique los motivos de la decisión del crédito..."
                  disabled={
                    guardandoDecision
                  }
                  style={{
                    width: "100%",
                    resize: "vertical",
                    boxSizing:
                      "border-box",
                    padding: "14px",
                    borderRadius: "10px",
                    border:
                      "1px solid #d6d6d6",
                    font: "inherit"
                  }}
                />

                <small>
                  {observacionDecision.length}
                  /1500 caracteres
                </small>
              </div>

              <div
                className="risk-warning-box"
                style={{
                  marginTop: "20px"
                }}
              >
                La predicción de la IA funciona como
                apoyo para el análisis. La decisión
                final registrada corresponde al
                criterio del analista autorizado.
              </div>

              <div
                className="actions"
                style={{
                  marginTop: "22px",
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap"
                }}
              >
                <button
                  type="button"
                  className="btn btn-gray"
                  onClick={
                    cerrarModalDecision
                  }
                  disabled={
                    guardandoDecision
                  }
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    registrarDecision(
                      "rechazar"
                    )
                  }
                  disabled={
                    guardandoDecision
                  }
                  style={{
                    background: "#b42318",
                    color: "white"
                  }}
                >
                  {guardandoDecision
                    ? "Guardando..."
                    : "✕ Rechazar crédito"}
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    registrarDecision(
                      "aprobar"
                    )
                  }
                  disabled={
                    guardandoDecision
                  }
                  style={{
                    background: "#08783e",
                    color: "white"
                  }}
                >
                  {guardandoDecision
                    ? "Guardando..."
                    : "✓ Aprobar crédito"}
                </button>
              </div>
            </div>
          </div>
        )}
    </Layout>
  );
}

// ===========================================================
// COMPONENTES
// ===========================================================
function ResultadoIA({ evaluacion, scoreIa, nivelRiesgo, probabilidadMora, recomendacion }) {
  const nivel = String(evaluacion.nivelRiesgo || "").trim().toLowerCase();
  const claseNivel = ["bajo", "medio", "alto"].includes(nivel) ? `risk-level-${nivel}` : "";
  const scoreNumerico = Number(evaluacion.scoreIa);
  const angulo = evaluacion.scoreIa == null || !Number.isFinite(scoreNumerico)
    ? 0
    : Math.max(0, Math.min(100, scoreNumerico)) * 3.6;

  return (
    <div className={`score-box ${claseNivel}`} style={{ "--score-angle": `${angulo}deg` }}>
      <div className={evaluacion.scoreIa != null ? "circle" : "circle circle-pending"}>
        <div className="circle-inner">
          <span>{scoreIa}</span>
          <small>/ 100</small>
          Score IA
        </div>
      </div>

      <div className="risk-current">
        Nivel de riesgo
        <strong>{nivelRiesgo}</strong>
      </div>

      <div className="prediction-grid">
        <Prediction value={probabilidadMora} text="Probabilidad de mora" />
        <Prediction value={recomendacion} text="Recomendación IA" />
      </div>

      <div className="result-box">
        <h3>
          {evaluacion.nivelRiesgo
            ? `Clasificación: Riesgo ${evaluacion.nivelRiesgo}`
            : "Evaluación pendiente de procesamiento"}
        </h3>
        <p>
          {evaluacion.explicacion ||
            "Todavía no existe una explicación generada por el modelo."}
        </p>
      </div>
    </div>
  );
}

function InfoItem({
  title,
  value,
  extra = ""
}) {
  return (
    <div
      className={`bureau-item ${extra}`}
    >
      <strong>
        {title}
      </strong>

      <span>
        {value}
      </span>
    </div>
  );
}

function MetricCard({
  title,
  value,
  text,
  extra = ""
}) {
  return (
    <div
      className={`card ${extra}`}
    >
      <h3>
        {title}
      </h3>

      <div className="number">
        {value}
      </div>

      <p>
        {text}
      </p>
    </div>
  );
}

function History({
  title,
  extra = "",
  children
}) {
  return (
    <div
      className={`history-item ${extra}`}
    >
      <strong>
        {title}
      </strong>

      {children}
    </div>
  );
}

function Prediction({
  value,
  text
}) {
  return (
    <div className="prediction-card">
      <strong>
        {value}
      </strong>

      <span>
        {text}
      </span>
    </div>
  );
}
