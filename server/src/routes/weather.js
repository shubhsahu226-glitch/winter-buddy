import { Router } from 'express';
import { getWeatherData } from '../utils/weather.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { lat, lng } = req.query;
    const weather = await getWeatherData(lat, lng);
    res.json(weather);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Could not load weather data.' });
  }
});

export default router;

