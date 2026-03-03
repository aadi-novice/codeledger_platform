import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import QuestionList from './pages/QuestionList';
import ProblemView from './pages/ProblemView';
import Settings from './pages/Settings';
import CustomSeries from './pages/CustomSeries';
import CustomQuestions from './pages/CustomQuestions';
import CustomProblemView from './pages/CustomProblemView';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="linux-socials" element={<QuestionList />} />
          <Route path="problem/:id" element={<ProblemView />} />
          <Route path="custom" element={<CustomSeries />} />
          <Route path="custom/:seriesId" element={<CustomQuestions />} />
          <Route path="custom/solve/:questionId" element={<CustomProblemView />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
