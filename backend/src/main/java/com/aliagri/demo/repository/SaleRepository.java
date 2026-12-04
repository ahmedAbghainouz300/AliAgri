package com.aliagri.demo.repository;

import com.aliagri.demo.model.Sale;
import com.aliagri.demo.model.SaleItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface SaleRepository extends JpaRepository<Sale, Long> {

    @Query("""
            select i from SaleItem i
            join fetch i.sale s
            where s.cancelled = false
              and s.saleDate between :start and :end
              and (   lower(coalesce(s.customerNameSnapshot, ''))  like :q escape '\\'
                   or lower(coalesce(s.customerCinSnapshot, ''))   like :q escape '\\'
                   or lower(coalesce(i.productNameSnapshot, ''))   like :q escape '\\'
                   or lower(coalesce(i.licenseNumberSnapshot, '')) like :q escape '\\'
                   or lower(coalesce(i.unitSnapshot, ''))          like :q escape '\\')
            order by s.saleDate desc, s.id desc, i.id
            """)
    List<SaleItem> searchItems(@Param("start") LocalDate start,
                               @Param("end") LocalDate end,
                               @Param("q") String q);

    @Query("SELECT DISTINCT s FROM Sale s JOIN FETCH s.customer JOIN FETCH s.items i JOIN FETCH i.product")
    List<Sale> findAllWithDetails();
}