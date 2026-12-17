package br.com.urbansafe.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import br.com.urbansafe.backend.entity.TipoOcorrencia;

public interface TipoOcorrenciaRepository extends JpaRepository<TipoOcorrencia, Integer> {

    List<TipoOcorrencia> findByAtivoTrueOrderByNomeAsc();

    java.util.Optional<br.com.urbansafe.backend.entity.TipoOcorrencia> findByNomeIgnoreCase(String nome);

    boolean existsByNomeIgnoreCase(String nome);

    boolean existsByNomeIgnoreCaseAndIdNot(String nome, Integer id);
}