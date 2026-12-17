package br.com.urbansafe.backend.repository;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import br.com.urbansafe.backend.entity.Usuario;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {

    Optional<Usuario> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPerfilNome(String nome);

    /**
     * Carrega o perfil junto (open-in-view está desligado, então o LAZY não pode
     * ser resolvido depois).
     */
    @EntityGraph(attributePaths = "perfil")
    Optional<Usuario> findComPerfilByEmailIgnoreCase(String email);

    @EntityGraph(attributePaths = "perfil")
    Optional<Usuario> findComPerfilById(Integer id);

    @EntityGraph(attributePaths = "perfil")
    Page<Usuario> findAllBy(Pageable pageable);
}
