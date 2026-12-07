const arrangement = document.querySelector("#arrangement");
const status = document.querySelector("#status");
const punch = document.querySelector("#punch");
const receipt = document.querySelector("#receipt");
let session;

function reset() {
  session?.row.remove();
  session = undefined;
  arrangement.selectedIndex = 0;
  status.textContent = "Ready to clock in?";
  punch.textContent = "Clock in";
  punch.disabled = false;
  receipt.textContent = "Camera and location are off. This demo has no accounts or shared records.";
}

punch.addEventListener("click", () => {
  const time = new Date().toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" });
  if (!session) {
    const row = document.querySelector("#register").insertRow(0);
    const person = document.createElement("th");
    person.scope = "row";
    person.textContent = "Arden Reed (you)";
    row.append(person);
    row.insertCell().textContent = arrangement.value;
    row.insertCell().textContent = time;
    row.insertCell().textContent = "—";
    session = { row, arrival: arrangement.value };
    status.textContent = "You’re clocked in";
    punch.textContent = "Clock out";
    receipt.textContent = "This punch exists only in this tab.";
  } else {
    session.row.cells[1].textContent = session.arrival === arrangement.value
      ? session.arrival : session.arrival + " → " + arrangement.value;
    session.row.cells[3].textContent = time;
    status.textContent = "Day complete";
    punch.disabled = true;
    receipt.textContent = "Your sample session is complete. Reset to try again.";
  }
});
document.querySelector("#reset").addEventListener("click", reset);
