import { useEffect, useRef, useState } from "react";
import Layout from "../components/Layout";
import FiltroCedula from "../components/FiltroCedula";
import ResumenBuroCredito from "../components/ResumenBuroCredito";

import {
  obtenerClientes,
  obtenerSolicitudes,
  crearSolicitud,
  actualizarSolicitud,
  eliminarSolicitud,
  consultarBuroSimulado,
  registrarBuroManual
} from "../services/api";


// =========================================================
// FORMULARIO INICIAL
// =========================================================

const initialForm = {
  clienteId: "",
  cedula: "",
  nombres: "",
  correo: "",
  telefono: "",

  estadoCivil: "Soltero/a",
  ocupacion: "",
  direccion: "",

  ingresos: "",
  egresos: "",
  endeudamiento: "",
  empresa: "",
  antiguedad: "",
  capacidadPago: "",

  ventasAnuales: "",
  actividadEconomica: "",
  fuentePago: "",

  tipoCredito: "Consumo",
  productoCredito: "Mi15Libre",

  monto: "",
  plazo: "6 meses",
  estado: "Pendiente",
  destino: ""
};

// Los egresos declarados incluyen las cuotas de créditos.
function calcularIndicadoresFinancieros(formulario, buro) {
  if (formulario.ingresos === "" || formulario.egresos === "") {
    return { endeudamiento: "", capacidadPago: "" };
  }

  const ingresos = Number(formulario.ingresos);
  const egresos = Number(formulario.egresos);
  const cuota = Number(buro?.cuotaMensualTotal || 0);

  if (![ingresos, egresos, cuota].every(Number.isFinite) ||
      ingresos < 0 || egresos < 0 || cuota < 0) {
    return { endeudamiento: "", capacidadPago: "" };
  }

  // El modelo admite un porcentaje de 0 a 100.
  const porcentaje = ingresos > 0
    ? Math.min(100, cuota / ingresos * 100)
    : cuota > 0 ? 100 : 0;

  return {
    endeudamiento: buro && !buro.sinHistorial && buro.cuotaMensualTotal != null
      ? porcentaje.toFixed(2) : formulario.endeudamiento,
    capacidadPago: Math.max(0, ingresos - egresos).toFixed(2)
  };
}


export default function Solicitudes() {

  // =========================================================
  // USUARIO Y PERMISOS
  // =========================================================

  let usuario = null;

  try {

    const usuarioGuardado =
      sessionStorage.getItem("usuario");

    if (usuarioGuardado) {

      usuario =
        JSON.parse(
          usuarioGuardado
        );
    }

  } catch (error) {

    console.error(
      "Error al obtener usuario:",
      error
    );
  }


  const puedeModificar =
    usuario?.rol === "ADMIN" ||
    usuario?.rol === "ANALISTA";


  const esGerencia =
    usuario?.rol === "GERENCIA";


  // =========================================================
  // ESTADOS
  // =========================================================

  const [form, setForm] =
    useState(initialForm);

  const [clientes, setClientes] =
    useState([]);
  const [cedulaCliente, setCedulaCliente] = useState("");

  const [solicitudes, setSolicitudes] =
    useState([]);
  const [cedulaBuscada, setCedulaBuscada] = useState("");
  const solicitudesFiltradas = solicitudes.filter((solicitud) =>
    String(solicitud.cliente?.cedula || "").includes(cedulaBuscada));
  const clientesParaSeleccion = clientes.filter((cliente) =>
    String(cliente.cedula || "").includes(cedulaCliente) ||
    String(cliente.id) === String(form.clienteId));

  const [guardando, setGuardando] =
    useState(false);
  const [errorFormulario, setErrorFormulario] = useState("");
  const [seccionError, setSeccionError] = useState("");

  const [resultadoBuro, setResultadoBuro] = useState(null);
  const [consultandoBuro, setConsultandoBuro] = useState(false);
  const [errorBuro, setErrorBuro] = useState("");
  const [mostrarBuroManual, setMostrarBuroManual] = useState(false);
  const [guardandoBuroManual, setGuardandoBuroManual] = useState(false);
  const [perfilManual, setPerfilManual] = useState({
    scoreBuro: "", deudaTotal: "", cuotaMensualTotal: "",
    valorVencidoTotal: "", diasMoraMaximos: ""
  });
  const [datosFinancierosConfirmados, setDatosFinancierosConfirmados] = useState(false);
  const [origenIndicadores, setOrigenIndicadores] = useState({
    endeudamiento: null,
    capacidadPago: null
  });
  const versionConsultaBuro = useRef(0);

  const [
    solicitudSeleccionada,
    setSolicitudSeleccionada
  ] = useState(null);

  const [modalVer, setModalVer] =
    useState(false);

  const [modoEdicion, setModoEdicion] =
    useState(false);

  const [
    solicitudEditandoId,
    setSolicitudEditandoId
  ] = useState(null);


  // =========================================================
  // CARGAR DATOS
  // =========================================================

  useEffect(() => {

    cargarClientes();

    cargarSolicitudes();

  }, []);


  const cargarClientes =
    async () => {

      try {

        const datos =
          await obtenerClientes();

        setClientes(
          datos
        );

      } catch (error) {

        console.error(
          "Error al cargar clientes:",
          error
        );

        alert(
          "No se pudieron cargar los clientes."
        );
      }
    };


  const cargarSolicitudes =
    async () => {

      try {

        const datos =
          await obtenerSolicitudes();

        setSolicitudes(
          datos
        );

      } catch (error) {

        console.error(
          "Error al cargar solicitudes:",
          error
        );
      }
    };


  // =========================================================
  // ACTUALIZAR FORMULARIO
  // =========================================================

  const update = (e) => {
    setErrorFormulario("");
    setSeccionError("");

    const {
      name,
      value
    } = e.target;

    if (["ingresos", "egresos", "endeudamiento", "empresa", "antiguedad", "capacidadPago"].includes(name)) {
      setDatosFinancierosConfirmados(false);
    }


    setForm((formAnterior) => {
      const actualizado = { ...formAnterior, [name]: value };
      return name === "ingresos" || name === "egresos"
        ? {
            ...actualizado,
            ...calcularIndicadoresFinancieros(actualizado, resultadoBuro)
          }
        : actualizado;
    });

    if (name === "ingresos" || name === "egresos") {
      setOrigenIndicadores({
        endeudamiento: resultadoBuro && !resultadoBuro.sinHistorial
          && resultadoBuro.cuotaMensualTotal != null ? "calculado" : null,
        capacidadPago: "calculado"
      });
    } else if (name === "endeudamiento" || name === "capacidadPago") {
      setOrigenIndicadores((anterior) => ({
        ...anterior,
        [name]: "ajustado"
      }));
    }
  };

  const mostrarErrorFormulario = (mensaje) => {
    setErrorFormulario(mensaje);
    const seccion = /cliente/i.test(mensaje) ? "solicitud-cliente"
      : /ingres|egres|endeud|capacidad|cuota|financier/i.test(mensaje) ? "solicitud-finanzas"
        : /antigüedad|actividad|ventas|fuente/i.test(mensaje) ? "solicitud-actividad"
          : "solicitud-credito";
    setSeccionError(seccion);
    requestAnimationFrame(() => document.getElementById(seccion)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const consultarBuroCliente = async (clienteId) => {
    if (!clienteId || !puedeModificar) return;

    const version = ++versionConsultaBuro.current;
    setConsultandoBuro(true);
    setResultadoBuro(null);
    setErrorBuro("");
    setDatosFinancierosConfirmados(false);

    try {
      const datos = await consultarBuroSimulado(clienteId);
      if (version !== versionConsultaBuro.current) return;
      if (String(datos.clienteId) !== String(clienteId) || datos.simulado !== true) {
        throw new Error("La respuesta del simulador no corresponde al cliente seleccionado.");
      }
      if (typeof datos.sinHistorial !== "boolean" ||
          !Number.isFinite(datos.cuotaMensualTotal)) {
        throw new Error("El backend no devolvió un perfil crediticio válido.");
      }

      setResultadoBuro(datos);
      // La consulta externa no reemplaza datos declarados por el solicitante.
      // Los indicadores se sugieren al editar ingresos o egresos.
    } catch (error) {
      if (version === versionConsultaBuro.current) {
        setErrorBuro(error.message || "No se pudo consultar el perfil simulado.");
      }
    } finally {
      if (version === versionConsultaBuro.current) setConsultandoBuro(false);
    }
  };

  const guardarPerfilManual = async () => {
    if (!form.clienteId || !puedeModificar) return;
    if (perfilManual.scoreBuro === "") {
      setErrorBuro("Ingrese un puntaje entre 1 y 1000.");
      return;
    }
    const clienteId = form.clienteId;
    const version = versionConsultaBuro.current;
    const opcional = (valor) => valor === "" ? null : Number(valor);
    try {
      setGuardandoBuroManual(true);
      setErrorBuro("");
      const datos = await registrarBuroManual(clienteId, {
        scoreBuro: Number(perfilManual.scoreBuro),
        deudaTotal: opcional(perfilManual.deudaTotal),
        cuotaMensualTotal: opcional(perfilManual.cuotaMensualTotal),
        valorVencidoTotal: opcional(perfilManual.valorVencidoTotal),
        diasMoraMaximos: opcional(perfilManual.diasMoraMaximos)
      });
      if (version !== versionConsultaBuro.current || String(datos.clienteId) !== String(clienteId)) return;
      setResultadoBuro(datos);
      setDatosFinancierosConfirmados(false);
      setMostrarBuroManual(false);
      setForm((anterior) => ({ ...anterior, ...calcularIndicadoresFinancieros(anterior, datos) }));
    } catch (error) {
      if (version === versionConsultaBuro.current) setErrorBuro(error.message || "No se pudo guardar el perfil manual.");
    } finally {
      setGuardandoBuroManual(false);
    }
  };


  // =========================================================
  // CAMBIAR TIPO DE CRÉDITO
  // =========================================================

  const cambiarTipoCredito = (e) => {

    const tipoCredito =
      e.target.value;


    let productoCredito = "";


    if (
      tipoCredito === "Consumo"
    ) {

      productoCredito =
        "Mi15Libre";
    }


    setForm(
      (formAnterior) => ({
        ...formAnterior,

        tipoCredito,

        productoCredito,

        ventasAnuales:
          tipoCredito === "Microcrédito" ||
          tipoCredito === "Productivo"
            ? formAnterior.ventasAnuales
            : ""
      })
    );
  };


  // =========================================================
  // CALCULAR SUBSEGMENTO VISUAL
  // =========================================================

  const calcularSubsegmento = () => {

    const tipo =
      form.tipoCredito;


    if (
      tipo === "Consumo"
    ) {

      return "Consumo";
    }


    if (
      tipo === "Inmobiliario"
    ) {

      return "Inmobiliario";
    }


    if (
      tipo === "Vivienda"
    ) {

      return "Vivienda";
    }


    if (
      tipo === "Educativo"
    ) {

      return "Educativo";
    }


    if (
      tipo !== "Microcrédito" &&
      tipo !== "Productivo"
    ) {

      return "No determinado";
    }


    if (
      form.ventasAnuales === ""
    ) {

      return "Ingrese las ventas anuales";
    }


    const ventas =
      Number(
        form.ventasAnuales
      );


    // =======================================================
    // MICROCRÉDITO
    // =======================================================

    if (
      tipo === "Microcrédito"
    ) {

      if (
        ventas <= 20000
      ) {

        return "Microcrédito Minorista";
      }


      if (
        ventas <= 120000
      ) {

        return "Microcrédito de Acumulación Simple";
      }


      if (
        ventas <= 300000
      ) {

        return "Microcrédito de Acumulación Ampliada";
      }


      return "Ventas superiores al rango de Microcrédito";
    }


    // =======================================================
    // PRODUCTIVO
    // =======================================================

    if (
      ventas <= 300000
    ) {

      return "Las ventas deben superar USD 300.000";
    }


    if (
      ventas <= 1500000
    ) {

      return "Productivo PYMES";
    }


    if (
      ventas <= 7000000
    ) {

      return "Productivo Empresarial";
    }


    return "Productivo Corporativo";
  };


  // =========================================================
  // SELECCIONAR CLIENTE
  // =========================================================

  const seleccionarCliente = (e) => {

    versionConsultaBuro.current += 1;
    setResultadoBuro(null);
    setErrorBuro("");
    setMostrarBuroManual(false);
    setPerfilManual({ scoreBuro: "", deudaTotal: "", cuotaMensualTotal: "", valorVencidoTotal: "", diasMoraMaximos: "" });
    setConsultandoBuro(false);
    setOrigenIndicadores({ endeudamiento: null, capacidadPago: null });
    setDatosFinancierosConfirmados(false);

    const id =
      e.target.value;


    if (!id) {

      setForm(
        (formAnterior) => ({
          ...formAnterior,

          clienteId: "",
          cedula: "",
          nombres: "",
          correo: "",
          telefono: "",
          ingresos: "",
          egresos: "",
          endeudamiento: "",
          empresa: "",
          antiguedad: "",
          capacidadPago: ""
        })
      );

      return;
    }


    const cliente =
      clientes.find(
        (cliente) =>
          String(cliente.id) ===
          String(id)
      );


    if (!cliente) {

      return;
    }


    setForm(
      (formAnterior) => ({
        ...formAnterior,

        clienteId:
          cliente.id,

        cedula:
          cliente.cedula || "",

        nombres:
          `${cliente.nombres || ""} ${cliente.apellidos || ""}`.trim(),

        correo:
          cliente.correo || "",

        telefono:
          cliente.telefono || "",

        ingresos: "",
        egresos: "",
        endeudamiento: "",
        empresa: "",
        antiguedad: "",
        capacidadPago: ""
      })
    );

    consultarBuroCliente(cliente.id);
  };


  // =========================================================
  // LIMPIAR
  // =========================================================

  const limpiar = () => {
    setErrorFormulario("");
    setSeccionError("");

    versionConsultaBuro.current += 1;
    setResultadoBuro(null);
    setErrorBuro("");
    setMostrarBuroManual(false);
    setPerfilManual({ scoreBuro: "", deudaTotal: "", cuotaMensualTotal: "", valorVencidoTotal: "", diasMoraMaximos: "" });
    setConsultandoBuro(false);
    setOrigenIndicadores({ endeudamiento: null, capacidadPago: null });
    setDatosFinancierosConfirmados(false);

    setForm(
      initialForm
    );

    setModoEdicion(
      false
    );

    setSolicitudEditandoId(
      null
    );
  };


  // =========================================================
  // CONSTRUIR SOLICITUD
  // =========================================================

  const construirSolicitud = () => {

    return {

      consultaBuro: resultadoBuro?.id
        ? { id: resultadoBuro.id } : null,

      // -----------------------------------------------------
      // DATOS PERSONALES
      // -----------------------------------------------------

      estadoCivil:
        form.estadoCivil,

      ocupacion:
        form.ocupacion,

      direccion:
        form.direccion,


      // -----------------------------------------------------
      // INFORMACIÓN FINANCIERA
      // -----------------------------------------------------

      ingresosMensuales:
        Number(
          form.ingresos
        ),

      egresosMensuales:
        form.egresos
          ? Number(
              form.egresos
            )
          : 0,

      nivelEndeudamiento:
        form.endeudamiento
          ? Number(
              form.endeudamiento
            )
          : 0,

      empresa:
        form.empresa,

      antiguedadLaboral:
        form.antiguedad,

      capacidadPago:
        form.capacidadPago
          ? Number(
              form.capacidadPago
            )
          : 0,


      // -----------------------------------------------------
      // INFORMACIÓN ECONÓMICA
      // -----------------------------------------------------

      ventasAnuales:
        form.ventasAnuales !== ""
          ? Number(
              form.ventasAnuales
            )
          : null,

      actividadEconomica:
        form.actividadEconomica,

      fuentePago:
        form.fuentePago,


      // -----------------------------------------------------
      // CRÉDITO
      // -----------------------------------------------------

      tipoCredito:
        form.tipoCredito,

      productoCredito:
        form.productoCredito,

      /*
       * subsegmentoCredito NO se envía.
       *
       * El backend lo calcula y valida
       * automáticamente.
       */

      monto:
        Number(
          form.monto
        ),

      plazoMeses:
        Number(
          form.plazo.replace(
            " meses",
            ""
          )
        ),

      estado:
        modoEdicion
          ? form.estado
          : "Pendiente",

      destinoCredito:
        form.destino
    };
  };


  // =========================================================
  // VALIDAR FORMULARIO
  // =========================================================

  const validarFormulario = () => {
    setErrorFormulario("");

    if (
      !form.clienteId
    ) {

      mostrarErrorFormulario(
        "Debe seleccionar un cliente."
      );

      return false;
    }


    if (
      form.ingresos === ""
    ) {

      mostrarErrorFormulario(
        "Ingrese los ingresos mensuales."
      );

      return false;
    }


    if (
      Number(form.ingresos) < 0
    ) {

      mostrarErrorFormulario(
        "Los ingresos mensuales no pueden ser negativos."
      );

      return false;
    }

    if (form.egresos === "") {
      mostrarErrorFormulario("Ingrese los egresos mensuales totales para calcular los indicadores.");
      return false;
    }

    if (resultadoBuro?.cuotaMensualTotal != null && Number(form.egresos) < Number(resultadoBuro.cuotaMensualTotal)) {
      mostrarErrorFormulario("Los egresos totales no pueden ser menores que las cuotas registradas.");
      return false;
    }

    if (resultadoBuro && !datosFinancierosConfirmados) {
      mostrarErrorFormulario("Confirme los datos declarados y las cuotas registradas antes de guardar.");
      return false;
    }

    if (form.endeudamiento === "" || form.capacidadPago === "") {
      mostrarErrorFormulario("Revise el endeudamiento y la capacidad de pago antes de guardar.");
      return false;
    }


    if (
      !form.antiguedad.trim()
    ) {

      mostrarErrorFormulario(
        "Ingrese la antigüedad laboral o de la actividad económica."
      );

      return false;
    }


    if (
      form.monto === ""
    ) {

      mostrarErrorFormulario(
        "Ingrese el monto solicitado."
      );

      return false;
    }


    if (
      Number(form.monto) <= 0
    ) {

      mostrarErrorFormulario(
        "El monto solicitado debe ser mayor a cero."
      );

      return false;
    }


    if (
      !form.fuentePago
    ) {

      mostrarErrorFormulario(
        "Debe indicar la fuente principal de pago."
      );

      return false;
    }


    if (
      !form.destino.trim()
    ) {

      mostrarErrorFormulario(
        "Debe indicar el destino del crédito."
      );

      return false;
    }


    // -----------------------------------------------------
    // MICROCRÉDITO / PRODUCTIVO
    // -----------------------------------------------------

    if (
      form.tipoCredito === "Microcrédito" ||
      form.tipoCredito === "Productivo"
    ) {

      if (
        form.ventasAnuales === ""
      ) {

        mostrarErrorFormulario(
          "Debe ingresar las ventas anuales para este tipo de crédito."
        );

        return false;
      }


      if (
        Number(form.ventasAnuales) < 0
      ) {

        mostrarErrorFormulario(
          "Las ventas anuales no pueden ser negativas."
        );

        return false;
      }


      if (
        !form.actividadEconomica.trim()
      ) {

        mostrarErrorFormulario(
          "Debe ingresar la actividad económica."
        );

        return false;
      }
    }


    // -----------------------------------------------------
    // MICROCRÉDITO
    // -----------------------------------------------------

    if (
      form.tipoCredito === "Microcrédito"
    ) {

      if (
        Number(form.ventasAnuales) > 300000
      ) {

        mostrarErrorFormulario(
          "Las ventas anuales superan el rango de Microcrédito."
        );

        return false;
      }


      if (
        !form.productoCredito
      ) {

        mostrarErrorFormulario(
          "Debe seleccionar un producto de Microcrédito."
        );

        return false;
      }
    }


    // -----------------------------------------------------
    // PRODUCTIVO
    // -----------------------------------------------------

    if (
      form.tipoCredito === "Productivo" &&
      Number(form.ventasAnuales) <= 300000
    ) {

      mostrarErrorFormulario(
        "Para crédito Productivo las ventas anuales deben superar los USD 300.000."
      );

      return false;
    }


    return true;
  };


  // =========================================================
  // GUARDAR / ACTUALIZAR
  // =========================================================

  const guardar = async (e) => {

    e.preventDefault();


    if (
      !puedeModificar
    ) {

      alert(
        "No tiene permisos para modificar solicitudes."
      );

      return;
    }


    if (
      !validarFormulario()
    ) {

      return;
    }


    const solicitud =
      construirSolicitud();


    try {

      setGuardando(
        true
      );


      if (
        modoEdicion
      ) {

        const solicitudActualizada =
          await actualizarSolicitud(
            solicitudEditandoId,
            form.clienteId,
            solicitud
          );


        console.log(
          "Solicitud actualizada:",
          solicitudActualizada
        );


        alert(
          "Solicitud actualizada correctamente."
        );

      } else {

        const nuevaSolicitud =
          await crearSolicitud(
            form.clienteId,
            solicitud
          );


        console.log(
          "Solicitud registrada:",
          nuevaSolicitud
        );


        alert(
          `Solicitud registrada correctamente.\n\nCódigo: ${
            nuevaSolicitud.codigoSolicitud ||
            ""
          }`
        );
      }


      await cargarSolicitudes();

      limpiar();

    } catch (error) {

      console.error(
        "Error al guardar la solicitud:",
        error
      );


      const mensajeBackend =
        error?.response?.data?.message ||
        error?.response?.data?.mensaje ||
        error?.message;


      mostrarErrorFormulario(mensajeBackend || (modoEdicion
        ? "No se pudo actualizar la solicitud."
        : "No se pudo registrar la solicitud."));

    } finally {

      setGuardando(
        false
      );
    }
  };


  // =========================================================
  // VER SOLICITUD
  // =========================================================

  const verSolicitud = (
    solicitud
  ) => {

    setSolicitudSeleccionada(
      solicitud
    );

    setModalVer(
      true
    );
  };


  const cerrarModalVer = () => {

    setModalVer(
      false
    );

    setSolicitudSeleccionada(
      null
    );
  };


  // =========================================================
  // EDITAR SOLICITUD
  // =========================================================

  const editarSolicitud = (
    solicitud
  ) => {

    if (
      !puedeModificar
    ) {

      return;
    }


    const cliente =
      solicitud.cliente;

    versionConsultaBuro.current += 1;
    setResultadoBuro(solicitud.consultaBuro || null);
    setErrorBuro("");
    setMostrarBuroManual(false);
    setPerfilManual({ scoreBuro: "", deudaTotal: "", cuotaMensualTotal: "", valorVencidoTotal: "", diasMoraMaximos: "" });
    setConsultandoBuro(false);
    setOrigenIndicadores({ endeudamiento: null, capacidadPago: null });
    setDatosFinancierosConfirmados(false);


    setForm({

      clienteId:
        cliente?.id || "",

      cedula:
        cliente?.cedula || "",

      nombres:
        cliente
          ? `${cliente.nombres || ""} ${cliente.apellidos || ""}`.trim()
          : "",

      correo:
        cliente?.correo || "",

      telefono:
        cliente?.telefono || "",


      estadoCivil:
        solicitud.estadoCivil ||
        "Soltero/a",

      ocupacion:
        solicitud.ocupacion ||
        "",

      direccion:
        solicitud.direccion ||
        "",


      ingresos:
        solicitud.ingresosMensuales ??
        "",

      egresos:
        solicitud.egresosMensuales ??
        "",

      endeudamiento:
        solicitud.nivelEndeudamiento ??
        "",

      empresa:
        solicitud.empresa ||
        "",

      antiguedad:
        solicitud.antiguedadLaboral ||
        "",

      capacidadPago:
        solicitud.capacidadPago ??
        "",


      ventasAnuales:
        solicitud.ventasAnuales ??
        "",

      actividadEconomica:
        solicitud.actividadEconomica ||
        "",

      fuentePago:
        solicitud.fuentePago ||
        "",


      tipoCredito:
        solicitud.tipoCredito ||
        "Consumo",

      productoCredito:
        solicitud.productoCredito ||
        (
          solicitud.tipoCredito === "Consumo"
            ? "Mi15Libre"
            : ""
        ),


      monto:
        solicitud.monto ??
        "",

      plazo:
        `${solicitud.plazoMeses || 6} meses`,

      estado:
        solicitud.estado ||
        "Pendiente",

      destino:
        solicitud.destinoCredito ||
        ""
    });


    setSolicitudEditandoId(
      solicitud.id
    );

    setModoEdicion(
      true
    );


    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };


  // =========================================================
  // ELIMINAR SOLICITUD
  // =========================================================

  const borrarSolicitud =
    async (solicitud) => {

      if (
        !puedeModificar
      ) {

        return;
      }


      const clienteNombre =
        solicitud.cliente
          ? `${solicitud.cliente.nombres || ""} ${solicitud.cliente.apellidos || ""}`.trim()
          : "este cliente";


      const codigo =
        solicitud.codigoSolicitud ||
        "la solicitud seleccionada";


      const confirmar =
        window.confirm(
          `¿Está seguro de eliminar ${codigo} de ${clienteNombre}?\n\nEsta acción no se puede deshacer.`
        );


      if (
        !confirmar
      ) {

        return;
      }


      try {

        await eliminarSolicitud(
          solicitud.id
        );


        alert(
          "Solicitud eliminada correctamente."
        );


        if (
          solicitudEditandoId ===
          solicitud.id
        ) {

          limpiar();
        }


        if (
          solicitudSeleccionada?.id ===
          solicitud.id
        ) {

          cerrarModalVer();
        }


        await cargarSolicitudes();

      } catch (error) {

        console.error(
          "Error al eliminar solicitud:",
          error
        );


        alert(
          "No se pudo eliminar la solicitud."
        );
      }
    };


  // =========================================================
  // FORMATEAR DINERO
  // =========================================================

  const formatearDinero = (
    valor
  ) => {

    return `$${Number(
      valor || 0
    ).toLocaleString(
      "es-EC",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    )}`;
  };


  // =========================================================
  // CLASE ESTADO
  // =========================================================

  const obtenerClaseEstado = (
    estado
  ) => {

    if (
      estado === "Aprobado"
    ) {

      return "aprobado";
    }


    if (
      estado === "Rechazado"
    ) {

      return "rechazado";
    }


    if (
      estado === "En evaluación"
    ) {

      return "evaluacion";
    }


    return "pendiente";
  };


  // =========================================================
  // RETURN
  // =========================================================

  return (

    <Layout title="Registro de Solicitud de Crédito">

      {errorFormulario && <p className="form-error-banner" role="alert">{errorFormulario}</p>}

      {puedeModificar && (
        <nav className="request-steps" aria-label="Secciones de la solicitud">
          {[
            { id: "solicitud-cliente", numero: "01", titulo: "Cliente", completo: Boolean(form.clienteId) },
            { id: "solicitud-buro", numero: "02", titulo: "Buró de crédito", completo: Boolean(resultadoBuro), opcional: true },
            { id: "solicitud-finanzas", numero: "03", titulo: "Finanzas", completo: form.ingresos !== "" && form.egresos !== "" && form.endeudamiento !== "" && form.capacidadPago !== "" && Boolean(form.antiguedad.trim()) },
            { id: "solicitud-actividad", numero: "04", titulo: "Actividad", completo: Boolean(form.fuentePago) && (!["Microcrédito", "Productivo"].includes(form.tipoCredito) || (form.ventasAnuales !== "" && Boolean(form.actividadEconomica.trim()))) },
            { id: "solicitud-credito", numero: "05", titulo: "Crédito y guardar", completo: Number(form.monto) > 0 && Boolean(form.destino.trim()) }
          ].map((paso) => (
            <a href={`#${paso.id}`} key={paso.id} className={paso.completo ? "step-complete" : ""}>
              <span>{paso.numero}</span> {paso.titulo}
              <small>{paso.completo ? "Completo" : paso.opcional ? "Opcional" : "Pendiente"}</small>
            </a>
          ))}
        </nav>
      )}

      {/* =====================================================
          TARJETAS SUPERIORES
      ===================================================== */}

      <section className="summary-cards three">

        <div className="summary-card">

          <h3>
            Cliente seleccionado
          </h3>

          <strong>
            {form.nombres ||
              "Sin seleccionar"}
          </strong>

        </div>


        <div className="summary-card yellow">

          <h3>
            Monto solicitado
          </h3>

          <strong>

            {form.monto
              ? formatearDinero(
                  form.monto
                )
              : "$0,00"}

          </strong>

        </div>


        <div className="summary-card orange">

          <h3>
            Estado de la solicitud
          </h3>

          <strong>
            {form.estado ||
              "Pendiente"}
          </strong>

        </div>

      </section>


      {/* =====================================================
          FORMULARIO ADMIN / ANALISTA
      ===================================================== */}

      {puedeModificar && (

        <>

          {modoEdicion && (

            <div className="editing-alert">

              <div>

                <strong>
                  ✏️ Editando solicitud
                </strong>

                <span>
                  Modifique los datos necesarios y presione Actualizar solicitud.
                </span>

              </div>


              <button
                type="button"
                onClick={limpiar}
              >
                Cancelar edición
              </button>

            </div>

          )}


          <form
            onSubmit={guardar}
          >

            {/* =================================================
                DATOS PERSONALES
            ================================================= */}

            <section className="panel request-section" id="solicitud-cliente">
              {seccionError === "solicitud-cliente" && <p className="form-error-inline" role="alert">{errorFormulario}</p>}

              <h2 className="section-title">
                Datos personales
              </h2>


              <div className="form-grid">

                <div className="form-group">

                  <FiltroCedula id="buscar-cedula-cliente-solicitud" valor={cedulaCliente}
                    alCambiar={setCedulaCliente} encontrados={clientesParaSeleccion.length} total={clientes.length} />

                  <label>
                    Seleccionar cliente
                  </label>

                  <select
                    name="clienteId"
                    value={form.clienteId}
                    onChange={seleccionarCliente}
                  >

                    <option value="">
                      Seleccione un cliente
                    </option>


                    {clientesParaSeleccion.map(
                      (cliente) => (

                        <option
                          key={cliente.id}
                          value={cliente.id}
                        >
                          {cliente.cedula}
                          {" - "}
                          {cliente.nombres}
                          {" "}
                          {cliente.apellidos}
                        </option>

                      )
                    )}

                  </select>

                </div>


                <div className="form-group">

                  <label>
                    Cédula
                  </label>

                  <input
                    name="cedula"
                    value={form.cedula}
                    readOnly
                    placeholder="Cédula del cliente"
                  />

                </div>


                <div className="form-group">

                  <label>
                    Nombres completos
                  </label>

                  <input
                    name="nombres"
                    value={form.nombres}
                    readOnly
                    placeholder="Nombre del solicitante"
                  />

                </div>


                <div className="form-group">

                  <label>
                    Correo electrónico
                  </label>

                  <input
                    name="correo"
                    value={form.correo}
                    readOnly
                    placeholder="correo@ejemplo.com"
                  />

                </div>


                <div className="form-group">

                  <label>
                    Teléfono
                  </label>

                  <input
                    name="telefono"
                    value={form.telefono}
                    readOnly
                    placeholder="0999999999"
                  />

                </div>


                <div className="form-group">

                  <label>
                    Estado civil
                  </label>

                  <select
                    name="estadoCivil"
                    value={form.estadoCivil}
                    onChange={update}
                  >

                    <option value="Soltero/a">
                      Soltero/a
                    </option>

                    <option value="Casado/a">
                      Casado/a
                    </option>

                    <option value="Unión libre">
                      Unión libre
                    </option>

                    <option value="Divorciado/a">
                      Divorciado/a
                    </option>

                    <option value="Viudo/a">
                      Viudo/a
                    </option>

                  </select>

                </div>


                <div className="form-group">

                  <label>
                    Ocupación
                  </label>

                  <input
                    name="ocupacion"
                    value={form.ocupacion}
                    onChange={update}
                    placeholder="Ej. Comerciante"
                  />

                </div>


                <div className="form-group full">

                  <label>
                    Dirección domiciliaria
                  </label>

                  <input
                    name="direccion"
                    value={form.direccion}
                    onChange={update}
                    placeholder="Ingrese la dirección del cliente"
                  />

                </div>

              </div>

            </section>


            <section className="panel request-section" id="solicitud-buro">
              <h2 className="section-title">Central de riesgos y comportamiento de pago</h2>
              <p>
                Puntaje de 1 a 1000: bueno desde 700, medio de 400 a 699 y malo por debajo de 400.
                El perfil generado por el simulador es ficticio. También puede ingresar temporalmente
                un puntaje y datos de pago de forma manual, identificados como tales.
              </p>
              <small>Comportamiento orientativo: al día si no hay mora ni valor vencido; atrasos hasta 30 días; mora si supera 30 días.</small>

              {form.clienteId && (
                <div className="buro-acciones">
                  <button type="button" className="btn btn-yellow" disabled={consultandoBuro}
                    onClick={() => consultarBuroCliente(form.clienteId)}>
                    {consultandoBuro ? "Consultando..." : "Usar perfil simulado"}
                  </button>
                  <button type="button" className="btn btn-gray"
                    onClick={() => setMostrarBuroManual((actual) => !actual)}>
                    {mostrarBuroManual ? "Cerrar ingreso manual" : "Ingresar datos manualmente"}
                  </button>
                  <button type="button" className="btn btn-gray" disabled
                    title="Pendiente de las credenciales del ambiente de pruebas">
                    Consultar Aval (próximamente)
                  </button>
                </div>
              )}

              {errorBuro && <p role="alert">{errorBuro}</p>}

              {mostrarBuroManual && form.clienteId && (
                <div className="buro-manual">
                  <p>Registro manual temporal. Solo guarde datos que pueda respaldar; no se presentarán como respuesta de Aval.</p>
                  <div className="form-grid">
                    {[
                      ["scoreBuro", "Puntaje externo (1 a 1000)", 1, 1000],
                      ["diasMoraMaximos", "Días máximos de mora", 0, undefined],
                      ["valorVencidoTotal", "Valor vencido (USD)", 0, undefined],
                      ["deudaTotal", "Deuda total (USD)", 0, undefined],
                      ["cuotaMensualTotal", "Cuota mensual estimada (USD)", 0, undefined]
                    ].map(([campo, titulo, minimo, maximo]) => (
                      <div className="form-group" key={campo}>
                        <label htmlFor={`buro-${campo}`}>{titulo}</label>
                        <input id={`buro-${campo}`} type="number" min={minimo} max={maximo}
                          step={campo === "scoreBuro" || campo === "diasMoraMaximos" ? "1" : "0.01"}
                          value={perfilManual[campo]}
                          onChange={(e) => setPerfilManual((actual) => ({ ...actual, [campo]: e.target.value }))} />
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn btn-green" disabled={guardandoBuroManual}
                    onClick={guardarPerfilManual}>
                    {guardandoBuroManual ? "Guardando..." : "Guardar perfil manual"}
                  </button>
                </div>
              )}

              <ResumenBuroCredito resultado={resultadoBuro} formatearDinero={formatearDinero} />
            </section>

            {/* =================================================
                INFORMACIÓN FINANCIERA
            ================================================= */}

            <section className="panel request-section" id="solicitud-finanzas">
              {seccionError === "solicitud-finanzas" && <p className="form-error-inline" role="alert">{errorFormulario}</p>}

              <h2 className="section-title">
                Información financiera
              </h2>

              <p>
                Ingrese los valores declarados por el solicitante y contrástelos con
                sus documentos. El perfil simulado o manual solo aporta las cuotas registradas;
                no proporciona ingresos, empresa ni antigüedad laboral.
              </p>


              <div className="form-grid">

                <div className="form-group">

                  <label>
                    Ingresos mensuales
                  </label>

                  <input
                    name="ingresos"
                    value={form.ingresos}
                    onChange={update}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Ej. 850.00"
                  />

                  <small>
                    Ingrese el valor declarado y confirmado con documentos.
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Egresos mensuales totales (incluidas cuotas)
                  </label>

                  <input
                    name="egresos"
                    value={form.egresos}
                    onChange={update}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Ej. 420.00"
                  />

                  <small>
                    Incluya gastos habituales y cuotas. {resultadoBuro && !resultadoBuro.sinHistorial
                      ? `Cuotas registradas: ${formatearDinero(resultadoBuro.cuotaMensualTotal)}.`
                      : ""}
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Nivel de endeudamiento (%)
                  </label>

                  <input
                    name="endeudamiento"
                    value={form.endeudamiento}
                    onChange={update}
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="Ej. 30"
                  />

                  <small>
                    {origenIndicadores.endeudamiento === "calculado"
                      ? "Sugerencia: cuotas registradas / ingresos × 100; máximo 100 % para el modelo."
                      : origenIndicadores.endeudamiento === "ajustado"
                        ? "Valor ajustado por el analista."
                        : "Fuente: ingreso manual o cálculo con cuotas registradas."}
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Empresa / Lugar de trabajo
                  </label>

                  <input
                    name="empresa"
                    value={form.empresa}
                    onChange={update}
                    placeholder="Empresa o lugar de trabajo"
                  />

                  <small>
                    Ingrese el lugar de trabajo confirmado.
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Antigüedad laboral / actividad
                  </label>

                  <input
                    name="antiguedad"
                    value={form.antiguedad}
                    onChange={update}
                    placeholder="Ej. 2 años"
                  />

                  <small>
                    Ingrese la antigüedad confirmada.
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Capacidad de pago estimada
                  </label>

                  <input
                    name="capacidadPago"
                    value={form.capacidadPago}
                    onChange={update}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Ej. 250.00"
                  />

                  <small>
                    {origenIndicadores.capacidadPago === "calculado"
                      ? "Sugerencia: ingresos − egresos totales; mínimo USD 0."
                      : origenIndicadores.capacidadPago === "ajustado"
                        ? "Valor ajustado por el analista."
                        : "Fuente: ingreso manual o cálculo con cuotas registradas."}
                  </small>

                </div>

                {resultadoBuro && (
                  <div className="form-group full">
                    <label className="buro-confirmacion">
                      <input
                        type="checkbox"
                        checked={datosFinancierosConfirmados}
                        onChange={(e) => setDatosFinancierosConfirmados(e.target.checked)}
                      />{" "}
                      Confirmo que revisé los datos financieros declarados y que
                      los egresos totales incluyen los gastos habituales y las cuotas conocidas.
                    </label>
                  </div>
                )}

              </div>

            </section>


            {/* =================================================
                INFORMACIÓN ECONÓMICA
            ================================================= */}

            <section className="panel request-section" id="solicitud-actividad">
              {seccionError === "solicitud-actividad" && <p className="form-error-inline" role="alert">{errorFormulario}</p>}

              <h2 className="section-title">
                Información económica
              </h2>


              <div className="form-grid">

                <div className="form-group">

                  <label>
                    Actividad económica
                  </label>

                  <input
                    name="actividadEconomica"
                    value={form.actividadEconomica}
                    onChange={update}
                    placeholder="Ej. Comercio, transporte, agricultura..."
                  />

                  <small>
                    Obligatoria para Microcrédito y Productivo.
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Fuente principal de pago
                  </label>

                  <select
                    name="fuentePago"
                    value={form.fuentePago}
                    onChange={update}
                  >

                    <option value="">
                      Seleccione
                    </option>

                    <option value="Sueldo">
                      Sueldo
                    </option>

                    <option value="Ventas del negocio">
                      Ventas del negocio
                    </option>

                    <option value="Honorarios profesionales">
                      Honorarios profesionales
                    </option>

                    <option value="Ingresos por actividad comercial">
                      Ingresos por actividad comercial
                    </option>

                    <option value="Otros ingresos">
                      Otros ingresos
                    </option>

                  </select>

                </div>


                {(
                  form.tipoCredito ===
                    "Microcrédito" ||
                  form.tipoCredito ===
                    "Productivo"
                ) && (

                  <div className="form-group">

                    <label>
                      Ventas anuales
                    </label>

                    <input
                      name="ventasAnuales"
                      value={form.ventasAnuales}
                      onChange={update}
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Ej. 80000.00"
                    />

                    <small>
                      Permite determinar automáticamente el subsegmento.
                    </small>

                  </div>

                )}


                <div className="form-group">

                  <label>
                    Subsegmento calculado
                  </label>

                  <input
                    type="text"
                    value={calcularSubsegmento()}
                    readOnly
                  />

                  <small>
                    La clasificación definitiva es validada por el backend.
                  </small>

                </div>

              </div>

            </section>


            {/* =================================================
                INFORMACIÓN DEL CRÉDITO
            ================================================= */}

            <section className="panel request-section" id="solicitud-credito">
              {seccionError === "solicitud-credito" && <p className="form-error-inline" role="alert">{errorFormulario}</p>}

              <h2 className="section-title">
                Información del crédito
              </h2>


              <div className="form-grid">

                <div className="form-group">

                  <label>
                    Segmento de crédito
                  </label>

                  <select
                    name="tipoCredito"
                    value={form.tipoCredito}
                    onChange={cambiarTipoCredito}
                  >

                    <option value="Consumo">
                      Consumo
                    </option>

                    <option value="Microcrédito">
                      Microcrédito
                    </option>

                    <option value="Productivo">
                      Productivo
                    </option>

                    <option value="Inmobiliario">
                      Inmobiliario
                    </option>

                    <option value="Vivienda">
                      Vivienda de interés social o público
                    </option>

                    <option value="Educativo">
                      Educativo
                    </option>

                    {form.tipoCredito ===
                      "Comercial" && (

                      <option
                        value="Comercial"
                        disabled
                      >
                        Comercial - registro anterior
                      </option>

                    )}

                  </select>

                </div>


                {/* =============================================
                    PRODUCTO - CONSUMO
                ============================================= */}

                {form.tipoCredito ===
                  "Consumo" && (

                  <div className="form-group">

                    <label>
                      Producto de crédito
                    </label>

                    <select
                      name="productoCredito"
                      value={form.productoCredito}
                      onChange={update}
                    >

                      <option value="Mi15Libre">
                        Mi15Libre
                      </option>

                    </select>

                  </div>

                )}


                {/* =============================================
                    PRODUCTO - MICROCRÉDITO
                ============================================= */}

                {form.tipoCredito ===
                  "Microcrédito" && (

                  <div className="form-group">

                    <label>
                      Producto de crédito
                    </label>

                    <select
                      name="productoCredito"
                      value={form.productoCredito}
                      onChange={update}
                    >

                      <option value="">
                        Seleccione un producto
                      </option>

                      <option value="Mi15">
                        Mi15
                      </option>

                      <option value="15 Contigo Mujer">
                        15 Contigo Mujer
                      </option>

                      <option value="15 Sostenible">
                        15 Sostenible
                      </option>

                      <option value="Taxista">
                        Taxista
                      </option>

                    </select>

                  </div>

                )}


                {/* =============================================
                    OTROS SEGMENTOS
                ============================================= */}

                {form.tipoCredito !==
                  "Consumo" &&
                  form.tipoCredito !==
                    "Microcrédito" && (

                  <div className="form-group">

                    <label>
                      Producto de crédito
                    </label>

                    <input
                      name="productoCredito"
                      value={form.productoCredito}
                      onChange={update}
                      placeholder="Producto institucional, si aplica"
                    />

                    <small>
                      Campo opcional hasta definir el catálogo institucional.
                    </small>

                  </div>

                )}


                <div className="form-group">

                  <label>
                    Monto solicitado
                  </label>

                  <input
                    name="monto"
                    value={form.monto}
                    onChange={update}
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Ej. 5000.00"
                  />

                </div>


                <div className="form-group">

                  <label>
                    Plazo
                  </label>

                  <select
                    name="plazo"
                    value={form.plazo}
                    onChange={update}
                  >

                    <option>
                      6 meses
                    </option>

                    <option>
                      12 meses
                    </option>

                    <option>
                      24 meses
                    </option>

                    <option>
                      36 meses
                    </option>

                    <option>
                      48 meses
                    </option>

                    <option>
                      60 meses
                    </option>

                  </select>

                  <small>
                    Posteriormente se ajustará según el producto de crédito.
                  </small>

                </div>


                <div className="form-group">

                  <label>
                    Estado de la solicitud
                  </label>

                  <input
                    type="text"
                    value={
                      form.estado ||
                      "Pendiente"
                    }
                    readOnly
                  />

                  <small>
                    El estado se actualiza automáticamente según el proceso.
                  </small>

                </div>


                <div className="form-group full">

                  <label>
                    Destino del crédito
                  </label>

                  <textarea
                    name="destino"
                    value={form.destino}
                    onChange={update}
                    placeholder="Describa para qué será utilizado el crédito solicitado..."
                  />

                </div>

              </div>


              <div className="actions">

                <button
                  type="button"
                  className="btn btn-cancel"
                  onClick={limpiar}
                >

                  {modoEdicion
                    ? "Cancelar edición"
                    : "Cancelar"}

                </button>


                <button
                  type="button"
                  className="btn btn-clean"
                  onClick={limpiar}
                >
                  Limpiar
                </button>


                <button
                  type="submit"
                  className="btn btn-save"
                  disabled={guardando}
                >

                  {guardando
                    ? modoEdicion
                      ? "Actualizando..."
                      : "Guardando..."
                    : modoEdicion
                      ? "💾 Actualizar solicitud"
                      : "💾 Guardar solicitud"}

                </button>

              </div>

            </section>

          </form>

        </>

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
              borderLeft:
                "4px solid #009144",
              borderRadius:
                "6px"
            }}
          >

            👁️{" "}

            <strong>
              Modo consulta:
            </strong>{" "}

            Gerencia puede consultar las solicitudes registradas y revisar
            su información, pero no puede crear, editar ni eliminar solicitudes.

          </div>

        </section>

      )}


      {/* =====================================================
          SOLICITUDES REGISTRADAS
      ===================================================== */}

      <section className="panel solicitudes-listado">

        <div className="solicitudes-header">

          <div>

            <h2 className="section-title">
              Solicitudes registradas
            </h2>

            <p className="solicitudes-subtitle">
              Historial de solicitudes de crédito registradas en el sistema.
            </p>

          </div>


          <div className="solicitudes-total">

            Total:{" "}

            <strong>
              {solicitudes.length}
            </strong>

          </div>

        </div>

        <FiltroCedula id="buscar-cedula-solicitudes" valor={cedulaBuscada}
          alCambiar={setCedulaBuscada} encontrados={solicitudesFiltradas.length} total={solicitudes.length} />

        {solicitudes.length === 0 ? (

          <div className="empty-state">

            <span>
              📄
            </span>

            <h3>
              No existen solicitudes registradas
            </h3>

            <p>
              Las solicitudes creadas aparecerán en esta sección.
            </p>

          </div>

        ) : solicitudesFiltradas.length === 0 ? (

          <div className="empty-state" role="status">
            <h3>No se encontraron solicitudes para esa cédula</h3>
            <p>Revise el número ingresado o limpie el filtro.</p>
          </div>

        ) : (

          <div className="table-container">

            <table className="solicitudes-table">

              <thead>

                <tr>

                  <th>
                    Código
                  </th>

                  <th>
                    Cliente
                  </th>

                  <th>
                    Cédula
                  </th>

                  <th>
                    Segmento
                  </th>

                  <th>
                    Subsegmento
                  </th>

                  <th>
                    Producto
                  </th>

                  <th>
                    Monto
                  </th>

                  <th>
                    Plazo
                  </th>

                  <th>
                    Fecha
                  </th>

                  <th>
                    Estado
                  </th>

                  <th>
                    Acciones
                  </th>

                </tr>

              </thead>


              <tbody>

                {solicitudesFiltradas.map(
                  (solicitud) => (

                    <tr
                      key={solicitud.id}
                    >

                      <td>

                        <strong>
                          {solicitud.codigoSolicitud ||
                            "-"}
                        </strong>

                      </td>


                      <td>

                        <strong>

                          {solicitud.cliente
                            ? `${solicitud.cliente.nombres || ""} ${solicitud.cliente.apellidos || ""}`.trim()
                            : "Sin cliente"}

                        </strong>

                      </td>


                      <td>

                        {solicitud.cliente
                          ?.cedula ||
                          "-"}

                      </td>


                      <td>

                        {solicitud.tipoCredito ||
                          "-"}

                      </td>


                      <td>

                        {solicitud.subsegmentoCredito ||
                          "-"}

                      </td>


                      <td>

                        {solicitud.productoCredito ||
                          "-"}

                      </td>


                      <td className="monto-cell">

                        {formatearDinero(
                          solicitud.monto
                        )}

                      </td>


                      <td>

                        {solicitud.plazoMeses
                          ? `${solicitud.plazoMeses} meses`
                          : "-"}

                      </td>


                      <td>

                        {solicitud.fechaSolicitud
                          ? new Date(
                              solicitud.fechaSolicitud
                            ).toLocaleDateString(
                              "es-EC"
                            )
                          : "-"}

                      </td>


                      <td>

                        <span
                          className={`estado-badge ${obtenerClaseEstado(
                            solicitud.estado
                          )}`}
                        >

                          {solicitud.estado ||
                            "Pendiente"}

                        </span>

                      </td>


                      <td>

                        <div className="table-actions">

                          <button
                            type="button"
                            className="action-btn view"
                            title="Ver solicitud"
                            onClick={() =>
                              verSolicitud(
                                solicitud
                              )
                            }
                          >
                            👁
                          </button>


                          {puedeModificar && (

                            <>

                              <button
                                type="button"
                                className="action-btn edit"
                                title="Editar solicitud"
                                onClick={() =>
                                  editarSolicitud(
                                    solicitud
                                  )
                                }
                              >
                                ✏️
                              </button>


                              <button
                                type="button"
                                className="action-btn delete"
                                title="Eliminar solicitud"
                                onClick={() =>
                                  borrarSolicitud(
                                    solicitud
                                  )
                                }
                              >
                                🗑️
                              </button>

                            </>

                          )}

                        </div>

                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

          </div>

        )}

      </section>


      {/* =====================================================
          MODAL VER SOLICITUD
      ===================================================== */}

      {modalVer &&
        solicitudSeleccionada && (

          <div
            className="solicitud-modal-overlay"
            onClick={cerrarModalVer}
          >

            <div
              className="solicitud-modal"
              onClick={(e) =>
                e.stopPropagation()
              }
            >

              {/* =============================================
                  HEADER MODAL
              ============================================= */}

              <div className="solicitud-modal-header">

                <div>

                  <h2>
                    Detalle de la solicitud
                  </h2>

                  <p>

                    {solicitudSeleccionada
                      .codigoSolicitud ||
                      "Información completa del crédito"}

                  </p>

                </div>


                <button
                  type="button"
                  className="solicitud-modal-close"
                  onClick={cerrarModalVer}
                >
                  ×
                </button>

              </div>


              <div className="solicitud-modal-body">

                {/* ===========================================
                    CLIENTE
                =========================================== */}

                <div className="solicitud-detail-section">

                  <h3>
                    👤 Información del cliente
                  </h3>


                  <div className="solicitud-detail-grid">

                    <div>

                      <span>
                        Nombre completo
                      </span>

                      <strong>

                        {solicitudSeleccionada.cliente
                          ? `${solicitudSeleccionada.cliente.nombres || ""} ${solicitudSeleccionada.cliente.apellidos || ""}`.trim()
                          : "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Cédula
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .cliente
                          ?.cedula ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Correo
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .cliente
                          ?.correo ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Teléfono
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .cliente
                          ?.telefono ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Estado civil
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .estadoCivil ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Ocupación
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .ocupacion ||
                          "-"}

                      </strong>

                    </div>


                    <div className="detail-full">

                      <span>
                        Dirección
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .direccion ||
                          "-"}

                      </strong>

                    </div>

                  </div>

                </div>


                {/* ===========================================
                    INFORMACIÓN FINANCIERA
                =========================================== */}

                <div className="solicitud-detail-section">

                  <h3>
                    💰 Información financiera
                  </h3>


                  <div className="solicitud-detail-grid">

                    <div>

                      <span>
                        Ingresos mensuales
                      </span>

                      <strong>

                        {formatearDinero(
                          solicitudSeleccionada
                            .ingresosMensuales
                        )}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Egresos mensuales
                      </span>

                      <strong>

                        {formatearDinero(
                          solicitudSeleccionada
                            .egresosMensuales
                        )}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Nivel de endeudamiento
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .nivelEndeudamiento ??
                          0}
                        %

                      </strong>

                    </div>


                    <div>

                      <span>
                        Capacidad de pago
                      </span>

                      <strong>

                        {formatearDinero(
                          solicitudSeleccionada
                            .capacidadPago
                        )}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Empresa / Lugar de trabajo
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .empresa ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Antigüedad laboral / actividad
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .antiguedadLaboral ||
                          "-"}

                      </strong>

                    </div>

                  </div>

                </div>


                {/* ===========================================
                    INFORMACIÓN ECONÓMICA
                =========================================== */}

                <div className="solicitud-detail-section">

                  <h3>
                    📊 Información económica
                  </h3>


                  <div className="solicitud-detail-grid">

                    <div>

                      <span>
                        Actividad económica
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .actividadEconomica ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Fuente de pago
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .fuentePago ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Ventas anuales
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .ventasAnuales != null
                          ? formatearDinero(
                              solicitudSeleccionada
                                .ventasAnuales
                            )
                          : "No aplica"}

                      </strong>

                    </div>

                  </div>

                </div>


                {/* ===========================================
                    INFORMACIÓN DEL CRÉDITO
                =========================================== */}

                <div className="solicitud-detail-section">

                  <h3>
                    💳 Información del crédito
                  </h3>


                  <div className="solicitud-detail-grid">

                    <div>

                      <span>
                        Código de solicitud
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .codigoSolicitud ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Segmento de crédito
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .tipoCredito ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Subsegmento
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .subsegmentoCredito ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Producto de crédito
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .productoCredito ||
                          "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Monto solicitado
                      </span>

                      <strong className="detail-money">

                        {formatearDinero(
                          solicitudSeleccionada
                            .monto
                        )}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Plazo
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .plazoMeses
                          ? `${solicitudSeleccionada.plazoMeses} meses`
                          : "-"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Estado
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .estado ||
                          "Pendiente"}

                      </strong>

                    </div>


                    <div>

                      <span>
                        Fecha de solicitud
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .fechaSolicitud
                          ? new Date(
                              solicitudSeleccionada
                                .fechaSolicitud
                            ).toLocaleString(
                              "es-EC"
                            )
                          : "-"}

                      </strong>

                    </div>


                    <div className="detail-full">

                      <span>
                        Destino del crédito
                      </span>

                      <strong>

                        {solicitudSeleccionada
                          .destinoCredito ||
                          "-"}

                      </strong>

                    </div>

                  </div>

                </div>

              </div>


              {/* =============================================
                  FOOTER MODAL
              ============================================= */}

              <div className="solicitud-modal-footer">

                <button
                  type="button"
                  className="btn btn-cancel"
                  onClick={cerrarModalVer}
                >
                  Cerrar
                </button>

              </div>

            </div>

          </div>

        )}

    </Layout>
  );
}
