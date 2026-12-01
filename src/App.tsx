import { useRoute } from './lib/router';
import Library from './screens/Library';
import KataDetail from './screens/KataDetail';
import Practice from './screens/Practice';
import Editor from './screens/Editor';
import Stats from './screens/Stats';
import Settings from './screens/Settings';
import TabBar from './components/TabBar';

export default function App() {
  const [screen, id] = useRoute();

  if (screen === 'practice' && id) return <Practice key={id} kataId={id} />;

  let body;
  let tab: 'library' | 'stats' | 'settings' = 'library';
  if (screen === 'kata' && id) body = <KataDetail key={id} kataId={id} />;
  else if (screen === 'edit' && id) body = <Editor key={id} kataId={id} />;
  else if (screen === 'stats') {
    body = <Stats />;
    tab = 'stats';
  } else if (screen === 'settings') {
    body = <Settings />;
    tab = 'settings';
  } else body = <Library />;

  return (
    <div className="app">
      <main className="page">{body}</main>
      <TabBar active={tab} />
    </div>
  );
}
