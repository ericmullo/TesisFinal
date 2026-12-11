import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularIndicadoresFinancieros } from "./calculosFinancieros.js";

test("suma cuota del buró a gastos declarados y calcula capacidad real", () => {
  const resultado = calcularIndicadoresFinancieros(
    { ingresos: "850", gastosHabituales: "300", egresos: "", endeudamiento: "" },
    { cuotaMensualTotal: 466.45, sinHistorial: false }
  );
  assert.deepEqual(resultado, {
    egresos: "766.45",
    endeudamiento: "54.88",
    capacidadPago: "83.55"
  });
});

test("conserva el total de una solicitud antigua sin sumar la cuota otra vez", () => {
  const resultado = calcularIndicadoresFinancieros(
    { ingresos: "850", gastosHabituales: null, egresos: 700, endeudamiento: "40" },
    { cuotaMensualTotal: 466.45, sinHistorial: false }
  );
  assert.equal(resultado.egresos, "700.00");
  assert.equal(resultado.capacidadPago, "150.00");
});
