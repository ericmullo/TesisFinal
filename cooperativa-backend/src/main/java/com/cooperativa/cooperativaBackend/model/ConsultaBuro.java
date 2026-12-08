package com.cooperativa.cooperativaBackend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "consultas_buro")
public class ConsultaBuro {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private Long clienteId;
    @Column(nullable = false, length = 20)
    private String fuente;
    private Integer scoreBuro;
    private Double deudaTotal;
    private Double cuotaMensualTotal;
    private Double valorVencidoTotal;
    private Integer diasMoraMaximos;
    @Column(nullable = false)
    private LocalDateTime fechaConsulta;

    @PrePersist
    public void prePersist() {
        if (fechaConsulta == null) fechaConsulta = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long clienteId) { this.clienteId = clienteId; }
    public String getFuente() { return fuente; }
    public void setFuente(String fuente) { this.fuente = fuente; }
    public Integer getScoreBuro() { return scoreBuro; }
    public void setScoreBuro(Integer scoreBuro) { this.scoreBuro = scoreBuro; }
    public Double getDeudaTotal() { return deudaTotal; }
    public void setDeudaTotal(Double deudaTotal) { this.deudaTotal = deudaTotal; }
    public Double getCuotaMensualTotal() { return cuotaMensualTotal; }
    public void setCuotaMensualTotal(Double cuotaMensualTotal) { this.cuotaMensualTotal = cuotaMensualTotal; }
    public Double getValorVencidoTotal() { return valorVencidoTotal; }
    public void setValorVencidoTotal(Double valorVencidoTotal) { this.valorVencidoTotal = valorVencidoTotal; }
    public Integer getDiasMoraMaximos() { return diasMoraMaximos; }
    public void setDiasMoraMaximos(Integer diasMoraMaximos) { this.diasMoraMaximos = diasMoraMaximos; }
    public LocalDateTime getFechaConsulta() { return fechaConsulta; }
    public void setFechaConsulta(LocalDateTime fechaConsulta) { this.fechaConsulta = fechaConsulta; }

    @Transient
    public String getNivelScore() {
        if (scoreBuro == null) return "SIN_HISTORIAL";
        if (scoreBuro >= 700) return "BUENO";
        if (scoreBuro >= 400) return "MEDIO";
        return "MALO";
    }

    @Transient
    public String getComportamientoPago() {
        if (diasMoraMaximos == null && valorVencidoTotal == null) return "SIN_DATOS";
        if (diasMoraMaximos != null && diasMoraMaximos > 30) return "MORA";
        if ((diasMoraMaximos != null && diasMoraMaximos > 0)
                || (valorVencidoTotal != null && valorVencidoTotal > 0)) return "ATRASOS";
        return "AL_DIA";
    }

    @Transient
    public boolean isSinHistorial() { return scoreBuro == null; }
    @Transient
    public boolean isSimulado() { return false; }
    @Transient
    public int getEscalaMinima() { return 1; }
    @Transient
    public int getEscalaMaxima() { return 1000; }
}
