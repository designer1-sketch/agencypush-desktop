window.AgencyPushViews = window.AgencyPushViews || {};

window.AgencyPushViews.taskList = function taskListView(root, props) {
  root.innerHTML = '';

  const wrap = document.createElement('section');
  wrap.className = 'view view-tasks';

  const header = document.createElement('header');
  header.className = 'view-header';
  const hello = document.createElement('p');
  hello.className = 'hello';
  hello.textContent = props.user && props.user.name ? 'Hi, ' + props.user.name : 'Your tasks';
  const logout = document.createElement('button');
  logout.type = 'button';
  logout.className = 'btn-text';
  logout.textContent = 'Sign out';
  logout.addEventListener('click', () => {
    props.onLogout();
  });
  header.append(hello, logout);

  const hours = document.createElement('section');
  hours.className = 'personal-hours';
  const hoursHeading = document.createElement('h2');
  hoursHeading.textContent = 'Your working hours';
  const hoursLine = document.createElement('p');
  hoursLine.className = 'personal-hours-line';

  function hoursPart(label, key, initial) {
    const span = document.createElement('span');
    span.appendChild(document.createTextNode(label + ' '));
    const value = document.createElement('strong');
    value.setAttribute('data-hours', key);
    value.textContent = initial;
    span.appendChild(value);
    return span;
  }

  hoursLine.append(
    hoursPart('Today', 'today', '0:00:00'),
    document.createTextNode(' · '),
    hoursPart('This week', 'week', '0:00:00'),
    document.createTextNode(' · '),
    hoursPart('Tasks this week', 'tasks', '0')
  );
  hours.append(hoursHeading, hoursLine);

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'search';
  search.placeholder = 'Search tasks';
  search.autocomplete = 'off';

  const status = document.createElement('p');
  status.className = 'status';
  status.textContent = 'Loading tasks…';

  const list = document.createElement('div');
  list.className = 'project-list';

  wrap.append(header, hours, search, status, list);
  root.appendChild(wrap);

  let projects = [];
  let byTask = Object.create(null);

  function paintSummary(totals) {
    const painted = window.AgencyPushFormat.formatPersonalHours(totals);
    hoursHeading.textContent = painted.heading;
    const today = hours.querySelector('[data-hours="today"]');
    const week = hours.querySelector('[data-hours="week"]');
    const tasks = hours.querySelector('[data-hours="tasks"]');
    if (today) {
      today.textContent = painted.today;
    }
    if (week) {
      week.textContent = painted.week;
    }
    if (tasks) {
      tasks.textContent = String(painted.tasksThisWeek);
    }
  }

  function matches(task, query) {
    if (!query) {
      return true;
    }
    const hay = (task.code + ' ' + task.name).toLowerCase();
    return hay.includes(query);
  }

  function renderList() {
    list.innerHTML = '';
    const query = search.value.trim().toLowerCase();
    let shown = 0;

    for (const project of projects) {
      const tasks = project.tasks.filter((task) => matches(task, query));
      if (tasks.length === 0) {
        continue;
      }

      const group = document.createElement('section');
      group.className = 'project';
      const heading = document.createElement('h2');
      heading.textContent = project.name;
      group.appendChild(heading);

      for (const task of tasks) {
        shown += 1;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'task-row';

        const name = document.createElement('span');
        name.className = 'task-row-name';
        name.textContent = task.name;
        btn.appendChild(name);

        const times = window.AgencyPushFormat.formatTaskTimes(byTask[task.id]);
        if (times) {
          const meta = document.createElement('span');
          meta.className = 'task-row-times';
          meta.textContent = 'Today ' + times.today + ' · Week ' + times.week;
          btn.appendChild(meta);
        }

        btn.addEventListener('click', () => {
          props.onPickTask({ project, task });
        });
        group.appendChild(btn);
      }

      list.appendChild(group);
    }

    if (shown === 0) {
      status.textContent = query ? 'No tasks match that search.' : 'No tasks available.';
      status.hidden = false;
    } else {
      status.hidden = true;
    }
  }

  search.addEventListener('input', renderList);

  (async function load() {
    try {
      const result = await props.loadProjects();
      projects = result.projects || [];
      renderList();
    } catch (err) {
      console.error('Failed to load projects and tasks', { err });
      status.hidden = false;
      status.classList.add('error');
      status.textContent = err && err.message ? err.message : 'Could not load tasks';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn-text';
      retry.textContent = 'Try again';
      retry.addEventListener('click', () => {
        if (typeof props.onRetry === 'function') {
          props.onRetry();
          return;
        }
        window.AgencyPushViews.taskList(root, props);
      });
      status.appendChild(retry);
    }

    if (typeof props.loadTotals !== 'function') {
      return;
    }
    try {
      const totals = await props.loadTotals();
      byTask = (totals && totals.byTask) || Object.create(null);
      paintSummary(totals);
      renderList();
    } catch (err) {
      console.error('Failed to load time totals', { err });
    }
  })();
};
