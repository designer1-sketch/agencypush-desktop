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

  wrap.append(header, search, status, list);
  root.appendChild(wrap);

  let projects = [];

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
        btn.textContent = task.name;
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
  })();
};
