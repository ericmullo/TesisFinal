package com.cooperativa.cooperativaBackend.controller;

import com.cooperativa.cooperativaBackend.exception.RecursoNoEncontradoException;
import com.cooperativa.cooperativaBackend.model.Cliente;
import com.cooperativa.cooperativaBackend.repository.ClienteRepository;
import com.cooperativa.cooperativaBackend.service.BuroCreditoSimuladoService;
import com.cooperativa.cooperativaBackend.service.BuroCreditoManualService;
import com.cooperativa.cooperativaBackend.dto.PerfilBuroManual;
import com.cooperativa.cooperativaBackend.model.ConsultaBuro;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/buro")
public class BuroCreditoController {

    private final BuroCreditoSimuladoService buroService;
    private final ClienteRepository clienteRepository;
    private final BuroCreditoManualService manualService;

    public BuroCreditoController(
            BuroCreditoSimuladoService buroService,
            ClienteRepository clienteRepository,
            BuroCreditoManualService manualService
    ) {
        this.buroService = buroService;
        this.clienteRepository = clienteRepository;
        this.manualService = manualService;
    }

    @GetMapping("/simular/cliente/{clienteId}")
    public ResponseEntity<Map<String, Object>> simular(@PathVariable Long clienteId) {
        Cliente cliente = clienteRepository.findById(clienteId)
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "Cliente no encontrado con ID: " + clienteId));

        return ResponseEntity.ok(buroService.consultar(clienteId, cliente.getCedula()));
    }

    @PostMapping("/manual/cliente/{clienteId}")
    public ResponseEntity<ConsultaBuro> registrarManual(
            @PathVariable Long clienteId, @RequestBody PerfilBuroManual perfil) {
        return ResponseEntity.ok(manualService.registrar(clienteId, perfil));
    }

    // Integración Aval V8 pendiente: no exponer ruta ni llamar al servicio externo
    // hasta recibir las credenciales completas y disponer de salida autorizada desde Ecuador.
}
