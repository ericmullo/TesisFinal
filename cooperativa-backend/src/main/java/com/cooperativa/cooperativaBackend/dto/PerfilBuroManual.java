package com.cooperativa.cooperativaBackend.dto;

public record PerfilBuroManual(
        Integer scoreBuro,
        Double deudaTotal,
        Double cuotaMensualTotal,
        Double valorVencidoTotal,
        Integer diasMoraMaximos
) {}
