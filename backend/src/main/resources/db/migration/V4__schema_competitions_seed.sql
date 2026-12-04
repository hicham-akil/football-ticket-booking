INSERT INTO competitions (code, name, country) VALUES
                                                   ('PL',  'Premier League',   'England'),
                                                   ('PD',  'Primera Division', 'Spain'),
                                                   ('BL1', 'Bundesliga',       'Germany'),
                                                   ('SA',  'Serie A',          'Italy'),
                                                   ('FL1', 'Ligue 1',          'France')
    ON DUPLICATE KEY UPDATE code = code;