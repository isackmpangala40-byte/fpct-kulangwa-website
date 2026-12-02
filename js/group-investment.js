document.addEventListener("DOMContentLoaded", () => {
  const groupButtons = [...document.querySelectorAll("[data-group-select]")];
  const steps = [...document.querySelectorAll(".investment-step")];
  const groupNameNodes = [...document.querySelectorAll("[data-selected-group]")];
  const groupNames = {
    fpct: "FPCT Kulangwa Hill",
    vijana: "Vijana FPCT Kulangwa Hill"
  };

  if (!groupButtons.length || !steps.length) return;

  const showStep = (stepId) => {
    const selectedStep = document.getElementById(stepId);
    if (!selectedStep) return;
    steps.forEach((step) => { step.hidden = step !== selectedStep; });
    selectedStep.focus({ preventScroll: true });
    selectedStep.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const visionCards = [...document.querySelectorAll("[data-vision-card], .investment-vision-card")];
  const visionSelection = document.getElementById("investmentVisionSelection");
  visionCards.forEach((card) => {
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", "false");

    const selectCard = () => {
      const isSelected = card.classList.toggle("is-selected");
      card.setAttribute("aria-pressed", String(isSelected));
      visionCards.forEach((otherCard) => {
        if (otherCard !== card) {
          otherCard.classList.remove("is-selected");
          otherCard.setAttribute("aria-pressed", "false");
        }
      });
      if (visionSelection) {
        const title = card.querySelector("h3");
        visionSelection.textContent = isSelected
          ? `Umechagua: ${title ? title.textContent : "Maono ya uwekezaji"}`
          : "Bofya card kuona uteuzi wake.";
      }
    };

    card.addEventListener("click", selectCard);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectCard();
      }
    });
  });

  const setContributionChoice = () => showStep("contributionChoice");

  groupButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedGroup = groupNames[button.dataset.groupSelect];
      if (!selectedGroup) return;
      groupNameNodes.forEach((node) => { node.textContent = selectedGroup; });
      groupButtons.forEach((groupButton) => {
        groupButton.setAttribute("aria-pressed", String(groupButton === button));
      });
      showStep("membershipStep");
    });
  });

  document.querySelectorAll("[data-membership-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.membershipChoice === "yes") setContributionChoice();
      else if (button.dataset.membershipChoice === "no") showStep("joiningGuide");
    });
  });

  const joinedAfterGuide = document.getElementById("joinedAfterGuide");
  if (joinedAfterGuide) joinedAfterGuide.addEventListener("click", setContributionChoice);

  document.querySelectorAll("[data-contribution-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.contributionChoice === "yes") showStep("contributionGuide");
      else if (button.dataset.contributionChoice === "no") showStep("thankYou");
    });
  });

  document.querySelectorAll("[data-flow-restart]").forEach((button) => {
    button.addEventListener("click", () => {
      groupButtons.forEach((groupButton) => groupButton.setAttribute("aria-pressed", "false"));
      steps.forEach((step) => { step.hidden = true; });
      const groupsHeading = document.getElementById("investment-groups-heading");
      if (groupsHeading) {
        groupsHeading.focus({ preventScroll: true });
        groupsHeading.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
});
