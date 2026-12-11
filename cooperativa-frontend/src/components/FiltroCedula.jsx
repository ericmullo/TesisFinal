export default function FiltroCedula({ id, valor, alCambiar, encontrados, total, autoFocus = false }) {
  return (
    <div className="filtro-cedula">
      <label htmlFor={id}>Buscar por cédula</label>
      <div className="filtro-cedula-controles">
        <input
          id={id}
          type="search"
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder="Escriba la cédula o sus primeros dígitos"
          value={valor}
          onChange={(event) => alCambiar(event.target.value.replace(/\D/g, "").slice(0, 10))}
        />
        {valor && <button type="button" className="btn btn-gray" onClick={() => alCambiar("")}>Limpiar</button>}
      </div>
      <small role="status">Mostrando {encontrados} de {total} registros</small>
    </div>
  );
}
