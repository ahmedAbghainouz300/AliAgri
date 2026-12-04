package com.aliagri.demo.repository;

import com.aliagri.demo.model.Purchase;
import com.aliagri.demo.model.PurchaseItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface PurchaseRepository extends JpaRepository<Purchase, Long> {

    @Query("""
            select i from PurchaseItem i
            join fetch i.purchase p
            join fetch p.provider pr
            where p.purchaseDate between :start and :end
              and (   lower(coalesce(p.providerNameSnapshot, ''))  like :q escape '\\'
                   or lower(coalesce(pr.phone, ''))                like :q escape '\\'
                   or lower(coalesce(i.productNameSnapshot, ''))   like :q escape '\\'
                   or lower(coalesce(i.licenseNumberSnapshot, '')) like :q escape '\\'
                   or lower(coalesce(i.unitSnapshot, ''))          like :q escape '\\')
            order by p.purchaseDate desc, p.id desc, i.id
            """)
    List<PurchaseItem> searchItems(@Param("start") LocalDate start,
                                   @Param("end") LocalDate end,
                                   @Param("q") String q);

    @Query("SELECT DISTINCT p FROM Purchase p JOIN FETCH p.provider JOIN FETCH p.items i JOIN FETCH i.product")
    List<Purchase> findAllWithDetails();
}