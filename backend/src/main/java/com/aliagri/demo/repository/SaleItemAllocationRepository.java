package com.aliagri.demo.repository;

import com.aliagri.demo.model.SaleItemAllocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SaleItemAllocationRepository extends JpaRepository<SaleItemAllocation, Long> {

    List<SaleItemAllocation> findBySaleItemIdIn(Collection<Long> saleItemIds);
}
