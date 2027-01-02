// Both a successful check-in and a repeat scan return USED.
export function checkInOutcome(result, matchId) {
  if (
    result?.valid === true &&
    result.status === "USED" &&
    (result.code == null || result.code === "CHECKED_IN") &&
    Number.isSafeInteger(matchId) &&
    matchId > 0 &&
    result.matchId === matchId
  ) {
    return {
      accepted: true,
      title: "Valid ticket — check-in successful",
      message: "Admit the ticket holder. This ticket is now marked as used.",
    };
  }
  if (result?.valid !== false) {
    return {
      title: "Check-in not confirmed",
      message: "Do not admit yet. Check the ticket status before trying again.",
    };
  }
  if (result.code === "MATCH_CANCELLED" || result.message === "Match was cancelled") {
    return {
      title: "Check-in refused",
      message: "Do not admit. The match was cancelled.",
    };
  }
  const refusal = [
    "Ticket is for a different match",
    "Admission has not opened yet",
    "Admission window has closed",
    "Match is not open for admission",
    "Match not found",
  ];
  if (
    ["ADMISSION_DENIED", "WRONG_MATCH", "MATCH_NOT_FOUND"].includes(result.code) ||
    refusal.includes(result.message)
  )
    return {
      title: "Check-in refused",
      message:
        "Do not admit. " +
        (result.message || "Check the match and admission window") +
        ".",
    };
  if (result.code === "ALREADY_USED" || result.status === "USED") {
    return {
      title: "Already checked in",
      message: "Do not admit again. This ticket was already used.",
    };
  }
  if (
    result.code === "REPLACED_QR" ||
    result.message === "Ticket QR code was replaced by a resale transfer"
  ) {
    return {
      title: "Invalid QR code",
      message: "Do not admit. This code was replaced when the ticket was resold.",
    };
  }
  const reason = {
    CANCELLED: "This ticket was cancelled.",
    FOR_SALE: "This ticket is listed for resale.",
  }[result.status];
  return {
    title: result.ticketId ? "Invalid ticket" : "Invalid QR code",
    message: "Do not admit. " + (reason || "Check-in was refused."),
  };
}
