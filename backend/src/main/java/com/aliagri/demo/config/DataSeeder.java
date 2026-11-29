package com.aliagri.demo.config;

import com.aliagri.demo.model.AppUser;
import com.aliagri.demo.model.Category;
import com.aliagri.demo.model.Unit;
import com.aliagri.demo.repository.AppUserRepository;
import com.aliagri.demo.repository.CategoryRepository;
import com.aliagri.demo.repository.UnitRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner initDatabase(
            CategoryRepository categoryRepo,
            UnitRepository unitRepo,
            AppUserRepository userRepo,
            PasswordEncoder passwordEncoder) {
        return args -> {
            if (userRepo.count() == 0) {
                userRepo.save(new AppUser("admin", passwordEncoder.encode("admin123")));
                System.out.println(">>> ADMIN USER CREATED: admin / admin123 <<<");
            }
            if (categoryRepo.count() == 0) {
                categoryRepo.saveAll(List.of(
                        new Category("Pesticide"),
                        new Category("Fertilizer"),
                        new Category("Tool")));
            }
            if (unitRepo.count() == 0) {
                unitRepo.saveAll(List.of(
                        new Unit("kg"),
                        new Unit("L"),
                        new Unit("unité")));
            }
        };
    }
}