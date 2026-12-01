package br.com.imperio.fitness.security;

import java.io.Serializable;
import java.util.UUID;

public record Actor(UUID id, String role, long authVersion, long authenticatedAt)
    implements Serializable {}
