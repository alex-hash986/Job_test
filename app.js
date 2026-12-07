"use strict";

const storageKey = "todo-list.tasks.v1";
const form = document.querySelector(".task-form");
const input = document.querySelector("#task-input");
const inputError = document.querySelector("#input-error");
const storageError = document.querySelector("#storage-error");
const filters = [...document.querySelectorAll("[data-filter]")];
const list = document.querySelector("#tasks");
const template = document.querySelector("#task-template");
const empty = document.querySelector("#empty");
const emptyTitle = document.querySelector("#empty-title");
const emptyDescription = document.querySelector("#empty-description");
const remaining = document.querySelector("#remaining");
const clear = document.querySelector("#clear");
const pluralRules = new Intl.PluralRules("ru");
const taskForms = { one: "задача", few: "задачи", many: "задач", other: "задачи" };
const emptyStates = {
  all: ["Задач пока нет", "Добавьте первую задачу, чтобы начать."],
  active: ["Нет активных задач", "Добавьте новую задачу или выберите другой фильтр."],
  completed: ["Нет выполненных задач", "Отметьте задачу галочкой, и она появится здесь."],
};

let tasks = loadTasks();
let filter = "all";
const rows = new Map();
const removing = new Set();

function loadTasks() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(stored)) throw new TypeError("Invalid task list");
    return stored.filter((task) =>
      task && typeof task.text === "string" && task.text.trim() &&
      typeof task.completed === "boolean"
    );
  } catch {
    storageError.textContent = "Не удалось загрузить сохранённые задачи.";
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
    storageError.textContent = "";
  } catch {
    storageError.textContent = "Не удалось сохранить задачи. После перезагрузки изменения могут пропасть.";
  }
}

function createRow(task) {
  const row = template.content.firstElementChild.cloneNode(true);
  const checkbox = row.querySelector(".checkbox");
  const deleteButton = row.querySelector(".delete");
  row.querySelector(".task-text").textContent = task.text;
  deleteButton.setAttribute("aria-label", `Удалить задачу «${task.text}»`);

  checkbox.addEventListener("change", () => {
    task.completed = checkbox.checked;
    saveTasks();
    if (!matchesFilter(task) && row.contains(document.activeElement)) {
      filters.find((button) => button.dataset.filter === filter).focus();
    }
    render();
  });
  deleteButton.addEventListener("click", () => removeTasks([task]));
  return row;
}

function matchesFilter(task) {
  return filter === "all" || task.completed === (filter === "completed");
}

function render() {
  let nextRow = null;
  for (const task of [...tasks].reverse()) {
    const row = rows.get(task);
    row.classList.toggle("is-completed", task.completed);
    row.querySelector(".checkbox").checked = task.completed;

    if (matchesFilter(task)) {
      if (row.parentNode !== list || row.nextElementSibling !== nextRow) {
        list.insertBefore(row, nextRow);
      }
      nextRow = row;
    } else {
      row.remove();
    }
  }

  const activeCount = tasks.filter((task) => !task.completed).length;
  const plural = pluralRules.select(activeCount);
  const verb = plural === "one" ? "Осталась" : "Осталось";
  remaining.textContent = `${verb} ${activeCount} ${taskForms[plural]}`;
  clear.disabled = activeCount === tasks.length;
  empty.hidden = tasks.some(matchesFilter) || removing.size > 0;
  const [title, description] = emptyStates[filter];
  if (emptyTitle.textContent !== title) {
    emptyTitle.textContent = title;
    emptyDescription.textContent = description;
  }
}

function removeTasks(selection) {
  const selected = new Set(selection);
  const shouldMoveFocus = document.activeElement === clear ||
    selection.some((task) => rows.get(task).contains(document.activeElement));
  tasks = tasks.filter((task) => !selected.has(task));
  saveTasks();

  if (shouldMoveFocus) {
    const nextTask = tasks.find(matchesFilter);
    (nextTask ? rows.get(nextTask).querySelector(".checkbox") : input).focus();
  }

  for (const task of selection) {
    const row = rows.get(task);
    rows.delete(task);
    if (!row.isConnected) continue;

    removing.add(row);
    row.inert = true;
    row.classList.add("is-removing");
    const animation = row.getAnimations().find((effect) => effect.animationName === "disappear");
    const finish = () => {
      row.remove();
      removing.delete(row);
      render();
    };
    if (animation) animation.finished.then(finish, finish);
    else finish();
  }
  render();
}

function clearInputError() {
  inputError.textContent = "";
  input.removeAttribute("aria-invalid");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = input.value.trim();
  if (!value) {
    inputError.textContent = "Введите текст задачи.";
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }

  const task = { text: value, completed: false };
  tasks.push(task);
  rows.set(task, createRow(task));
  saveTasks();
  if (filter === "completed") setFilter("all");
  else render();
  input.value = "";
  clearInputError();
  input.focus();
});

function setFilter(value) {
  filter = value;
  for (const button of filters) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  }
  render();
}

input.addEventListener("input", clearInputError);
for (const button of filters) {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
}
clear.addEventListener("click", () => removeTasks(tasks.filter((task) => task.completed)));

for (const task of tasks) rows.set(task, createRow(task));
render();
