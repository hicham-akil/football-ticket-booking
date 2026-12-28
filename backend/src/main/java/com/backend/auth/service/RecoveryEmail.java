package com.backend.auth.service;

public interface RecoveryEmail {
    void send(String recipient, String code);
}
