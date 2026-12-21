import React from "react";
import { useParams } from "react-router-dom";
import { ResalePurchase } from "../../components/shared/resale/ResalePurchase.jsx";

export function ResaleDetails() {
  const { id } = useParams();
  return <ResalePurchase key={id} id={id} />;
}
