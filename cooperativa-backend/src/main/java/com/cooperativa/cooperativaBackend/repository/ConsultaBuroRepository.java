package com.cooperativa.cooperativaBackend.repository;

import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConsultaBuroRepository extends JpaRepository<ConsultaBuro, Long> {
    Optional<ConsultaBuro> findTopByClienteIdOrderByFechaConsultaDesc(Long clienteId);
}
