// Variáveis globais
let map;
let currentUserType = 'citizen'; // Default para cidadão, será alterado pelo login
let currentMarkerMode = null;
let markers = []; // Armazenará objetos { id, latlng, type, description, photo, marker: L.Marker }
let employeeMarkers = [];

let osmLayer;
let satelliteLayer;

// Funções globais (definidas no escopo window)
function requestLocation() {
    getUserLocation();
}

function searchLocation() {
    document.getElementById('locationModal').style.display = 'block';
}

function closeLocationModal() {
    document.getElementById('locationModal').style.display = 'none';
}

function closeModal() {
    document.getElementById('reportModal').style.display = 'none';
}

function openAdminLoginModal() {
    document.getElementById('adminLoginModal').style.display = 'block';
    // Verificar se há login salvo
    const savedAdminLogin = localStorage.getItem('adminLogin');
    if (savedAdminLogin) {
        const loginData = JSON.parse(savedAdminLogin);
        document.getElementById('adminUsername').value = loginData.username;
        document.getElementById('rememberAdminLogin').checked = true;
    }
}

function closeAdminLoginModal() {
    document.getElementById('adminLoginModal').style.display = 'none';
    document.getElementById('adminUsername').value = '';
    document.getElementById('adminPassword').value = '';
    document.getElementById('rememberAdminLogin').checked = false;
}

function openEmployeeLoginModal() {
    document.getElementById('employeeLoginModal').style.display = 'block';
    // Verificar se há login salvo
    const savedEmployeeLogin = localStorage.getItem('employeeLogin');
    if (savedEmployeeLogin) {
        const loginData = JSON.parse(savedEmployeeLogin);
        document.getElementById('employeeUsername').value = loginData.username;
        document.getElementById('rememberEmployeeLogin').checked = true;
    }
}

function closeEmployeeLoginModal() {
    document.getElementById('employeeLoginModal').style.display = 'none';
    document.getElementById('employeeUsername').value = '';
    document.getElementById('employeePassword').value = '';
    document.getElementById('rememberEmployeeLogin').checked = false;
}

function loginAdmin() {
    const username = document.getElementById('adminUsername').value;
    const password = document.getElementById('adminPassword').value;
    const rememberLogin = document.getElementById('rememberAdminLogin').checked;

    // Credenciais de admin (exemplo simples)
    if (username === 'adm' && password === '12345') {
        setUserType('admin');
        
        // Salvar login se solicitado
        if (rememberLogin) {
            localStorage.setItem('adminLogin', JSON.stringify({ username: username }));
        } else {
            localStorage.removeItem('adminLogin');
        }
        
        closeAdminLoginModal();
        showNotification('Login de administrador bem-sucedido!', 'info');
    } else {
        showNotification('Usuário ou senha incorretos. Tente novamente.', 'error');
    }
}

function loginEmployee() {
    const username = document.getElementById('employeeUsername').value;
    const password = document.getElementById('employeePassword').value;
    const rememberLogin = document.getElementById('rememberEmployeeLogin').checked;

    // Credenciais de funcionário (exemplo simples)
    if (username === 'funcionario' && password === '123') {
        setUserType('employee');
        
        // Salvar login se solicitado
        if (rememberLogin) {
            localStorage.setItem('employeeLogin', JSON.stringify({ username: username }));
        } else {
            localStorage.removeItem('employeeLogin');
        }
        
        closeEmployeeLoginModal();
        showNotification('Login de funcionário bem-sucedido!', 'info');
    } else {
        showNotification('Usuário ou senha incorretos. Tente novamente.', 'error');
    }
}

function searchAddress() {
    const address = document.getElementById('addressInput').value.trim();
    if (!address) {
        showNotification('Por favor, digite um endereço!', 'warning');
        return;
    }

    showNotification('Buscando endereço...', 'info', 2000);

    // Usar Nominatim para geocodificação
    fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`)
        .then(response => response.json())
        .then(data => {
            if (data && data.length > 0) {
                const lat = parseFloat(data[0].lat);
                const lng = parseFloat(data[0].lon);
                goToLocation(lat, lng, data[0].display_name);
                closeLocationModal();
            } else {
                showNotification('Endereço não encontrado. Tente novamente.', 'warning', 4000);
            }
        })
        .catch(error => {
            console.error('Erro ao buscar endereço:', error);
            showNotification('Erro ao buscar endereço. Tente novamente.', 'error', 4000);
        });
}

function goToLocation(lat, lng, placeName) {
    // Remover marcador de localização do usuário existente
    map.eachLayer(function(layer) {
        if (layer.options && layer.options.className === 'user-location-marker') {
            map.removeLayer(layer);
        }
    });

    map.setView([lat, lng], 16);

    const userIcon = L.divIcon({
        html: `<div style="background: #667eea; color: white; width: 40px; height: 40px; \n                              border-radius: 50%; display: flex; align-items: center; \n                              justify-content: center; font-size: 20px; border: 4px solid white; \n                              box-shadow: 0 3px 15px rgba(0,0,0,0.3);">📍</div>`,
        className: 'user-location-marker',
        iconSize: [40, 40]
    });

    L.marker([lat, lng], { icon: userIcon })
        .addTo(map)
        .bindPopup(`<b>📍 ${placeName}</b><br>Sua localização atual`)
        .openPopup();

    updateExampleMarkersNearUser(lat, lng);
    showNotification(`Localização definida: ${placeName}`, 'info');
    closeLocationModal();
}

// Inicializar mapa
function initMap() {
    map = L.map('map', {
        center: [-8.5709, -36.8736],
        zoom: 15,
        zoomControl: true,
        scrollWheelZoom: true
    });

    // Camada OpenStreetMap padrão
    osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
        subdomains: ['a', 'b', 'c']
    });

    // Camada de satélite do Esri World Imagery
    satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        maxZoom: 19
    });

    // Adicionar a camada de satélite por padrão
    satelliteLayer.addTo(map);

    // Controlo de camadas
    const baseMaps = {
        "Satélite": satelliteLayer,
        "Ruas": osmLayer
    };

    L.control.layers(baseMaps).addTo(map);

    map.on('click', function(e) {
        if (currentMarkerMode) {
            if (currentUserType === 'admin') {
                addMarker(e.latlng, currentMarkerMode, false); // Admin abre modal para detalhamento
            } else {
                addMarker(e.latlng, currentMarkerMode, false); // Outros usuários também tentam, mas será bloqueado na função
            }
        }
    });

    if (currentUserType === 'employee' || currentUserType === 'admin') {
        simulateEmployeeLocations();
    }

    addExampleMarkers();
    getUserLocation();
}

function getUserLocation() {
    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                goToLocation(lat, lng, 'Sua Localização');
            },
            function(error) {
                showNotification('Não foi possível obter sua localização. Use "Buscar Endereço".', 'warning', 4000);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000
            }
        );
    } else {
        showNotification('Geolocalização não é suportada por este navegador.', 'error', 4000);
    }
}

function setUserType(type) {
    currentUserType = type;

    document.querySelectorAll('.user-type').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`.${type}`).classList.add('active');

    const tracker = document.getElementById('employeeTracker');
    if (type === 'employee' || type === 'admin') {
        tracker.style.display = 'block';
        simulateEmployeeLocations();
    } else {
        tracker.style.display = 'none';
        clearEmployeeMarkers();
    }

    // Ajustar visibilidade dos botões de adicionar marcador para admin
    const addMarkerButtons = document.querySelectorAll('.marker-btn.metralha-btn, .marker-btn.entulho-btn, .marker-btn.mato-verde-btn, .marker-btn.mato-seco-btn');
    if (currentUserType === 'admin') {
        addMarkerButtons.forEach(btn => btn.style.display = 'block');
    } else {
        addMarkerButtons.forEach(btn => btn.style.display = 'none');
    }
}

function setMarkerMode(mode) {
    currentMarkerMode = mode;

    document.querySelectorAll('.marker-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    const activeBtn = document.querySelector(`.${mode}-btn`);
    if (activeBtn) {
        activeBtn.classList.add('active');
    }
}

function addMarker(latlng, type, isAdminAction = false, description = '', photo = null) {
    const typeLabels = { 
        'metralha': 'Metralha', 
        'entulho': 'Entulho', 
        'mato-verde': 'Mato Verde', 
        'mato-seco': 'Mato Seco' 
    };
    
    // Criar ícone personalizado com cor correspondente
    const markerColor = getMarkerColor(type);
    const customIcon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="background-color: ${markerColor}; width: 25px; height: 25px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
        iconSize: [25, 25],
        iconAnchor: [12, 12]
    });
    
    const marker = L.marker(latlng, { icon: customIcon }).addTo(map);

    const markerData = {
        id: Date.now(), // ID único para o marcador
        latlng: latlng,
        type: type,
        description: description,
        photo: photo,
        marker: marker, // Armazenar a instância do marcador Leaflet
        location: '',
        priority: '',
        estimatedSize: '',
        additionalNotes: '',
        timestamp: new Date().toLocaleString('pt-BR')
    };

    markers.push(markerData);

    const popupContent = `
        <div style="text-align: center;">
            <h4>${typeLabels[type] || type}</h4>
            ${currentUserType === 'admin' ? '<p>Clique para ver detalhes (Admin)</p>' : (description ? `<p>${description}</p>` : '')}
            ${photo ? `<img src="${photo}" style="max-width: 100px; height: auto; margin-top: 10px;">` : ''}
        </div>
    `;

    marker.bindPopup(popupContent);

    // Adicionar evento de clique para admins verem detalhes
    if (currentUserType === 'admin') {
        marker.on('click', function() {
            showMarkerDetails(markerData);
        });
    }

    // Se for admin e não for uma ação direta (clique no botão), abrir modal para detalhamento
    if (currentUserType === 'admin' && !isAdminAction) {
        document.getElementById('problemType').value = typeLabels[type] || type;
        document.getElementById('reportModal').style.display = 'block';
        // Limpar campos do formulário
        document.getElementById('reportLocation').value = '';
        document.getElementById('description').value = '';
        document.getElementById('priority').value = '';
        document.getElementById('photo').value = '';
    } else if (currentUserType !== 'admin' && !isAdminAction) {
        // Funcionários e cidadãos não podem detalhar marcadores
        showNotification('Apenas administradores podem adicionar marcadores detalhados.', 'error');
        // Remover o marcador que foi adicionado
        map.removeLayer(marker);
        markers.pop();
        return;
    } else if (isAdminAction) {
        showNotification(`Marcador de ${typeLabels[type] || type} adicionado pelo Admin.`, 'info');
    }
    
    updateReportsList();
}

// Função para remover marcador por ID
function removeMarkerById(id) {
    if (currentUserType === 'admin') {
        const index = markers.findIndex(m => m.id === id);
        if (index !== -1) {
            map.removeLayer(markers[index].marker); // Remover o marcador Leaflet do mapa
            markers.splice(index, 1); // Remover os dados do marcador do array
            showNotification('Marcador removido pelo Admin.', 'info');
            updateReportsList(); // Atualizar a lista de relatórios
        } else {
            showNotification('Marcador não encontrado.', 'error');
        }
    } else {
        showNotification('Você não tem permissão para remover marcadores.', 'error');
    }
}

function getMarkerColor(type) {
    const colors = {
        'metralha': '#e53e3e',
        'entulho': '#8B4513',
        'mato-verde': '#2F855A',
        'mato-seco': '#ed8936'
    };
    return colors[type] || '#667eea';
}

function getTypeLabel(type) {
    const labels = {
        'metralha': 'Metralha',
        'entulho': 'Entulho',
        'mato-verde': 'Mato Verde',
        'mato-seco': 'Mato Seco'
    };
    return labels[type] || type;
}

function simulateEmployeeLocations() {
    // Função removida - não adicionar funcionários de exemplo
    clearEmployeeMarkers();
}

function clearEmployeeMarkers() {
    employeeMarkers.forEach(marker => {
        map.removeLayer(marker);
    });
    employeeMarkers = [];
}

function addExampleMarkers() {
    // Função removida - não adicionar marcadores de exemplo
    updateReportsList();
}

function updateExampleMarkersNearUser(userLat, userLng) {
    // Esta função pode ser adaptada para adicionar marcadores dinamicamente perto do usuário
    // Por enquanto, vamos apenas garantir que os relatórios sejam atualizados com base nos marcadores existentes
    updateReportsList();
}

function showNotification(message, type = 'info', duration = 4000) {
    const notification = document.createElement('div');
    const colors = { info: '#48bb78', warning: '#ed8936', error: '#f56565' };

    notification.innerHTML = `
        <div style="position: fixed; top: 100px; right: 20px; background: ${colors[type]}; \n                           color: white; padding: 1rem 1.5rem; border-radius: 10px; \n                           box-shadow: 0 5px 15px rgba(0,0,0,0.2); z-index: 2000; max-width: 350px;">\n            ${message}\n        </div>\n    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        if (document.body.contains(notification)) {
            document.body.removeChild(notification);
        }
    }, duration);
}

function updateReportsList() {
    const reportsListDiv = document.getElementById('reportsList');
    reportsListDiv.innerHTML = ''; // Limpar a lista atual

    // Filtrar apenas marcadores reais (não exemplos)
    const realMarkers = markers.filter(markerData => !markerData.isExample && markerData.marker && map.hasLayer(markerData.marker));

    if (realMarkers.length === 0) {
        reportsListDiv.innerHTML = '<p style="color: #666; text-align: center; padding: 1rem;">Nenhum relatório encontrado.</p>';
        return;
    }

    realMarkers.forEach(markerData => {
        const reportItem = document.createElement('div');
        reportItem.classList.add('report-item');

        const typeLabels = { 
            'metralha': 'Metralha', 
            'entulho': 'Entulho', 
            'mato-verde': 'Mato Verde', 
            'mato-seco': 'Mato Seco' 
        };
        const typeLabel = typeLabels[markerData.type] || markerData.type;
        const statusClass = markerData.status || 'pending'; // Default para pendente
        const statusText = statusClass === 'pending' ? 'Pendente' : (statusClass === 'progress' ? 'Em Progresso' : 'Concluído');

        let photoHtml = '';
        if (markerData.photo) {
            photoHtml = `<img src="${markerData.photo}" style="max-width: 100%; height: auto; margin-top: 10px; border-radius: 5px;">`;
        }

        let priorityHtml = '';
        if (markerData.priority) {
            const priorityColors = {
                'baixa': '#48bb78',
                'media': '#ed8936', 
                'alta': '#f56565',
                'urgente': '#e53e3e'
            };
            priorityHtml = `<span style="background: ${priorityColors[markerData.priority]}; color: white; padding: 0.2rem 0.5rem; border-radius: 10px; font-size: 0.8rem; margin-left: 0.5rem;">${markerData.priority.charAt(0).toUpperCase() + markerData.priority.slice(1)}</span>`;
        }

        reportItem.innerHTML = `
            <div class="report-header">
                <span class="report-type ${markerData.type}-btn">${typeLabel}</span>
                <span class="status ${statusClass}">${statusText}</span>
            </div>
            <p><strong>${markerData.location || markerData.description || 'Sem descrição'}</strong>${priorityHtml}</p>
            ${photoHtml}
            <small>Coordenadas: ${markerData.latlng.lat.toFixed(4)}, ${markerData.latlng.lng.toFixed(4)}</small>
        `;
        reportItem.addEventListener("click", function() {
            showMarkerDetails(markerData);
        });
        reportsListDiv.appendChild(reportItem);
    });
}

// Inicializar quando carregar
document.addEventListener('DOMContentLoaded', function() {
    initMap();

    document.getElementById('reportForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const description = document.getElementById('description').value;
        const location = document.getElementById('reportLocation').value;
        const priority = document.getElementById('priority').value;
        const photoInput = document.getElementById('photo');
        let photoBase64 = null;

        // Função para processar o relatório
        function processReport() {
            // Encontrar o último marcador adicionado (o que abriu o modal de relatório)
            const lastMarkerData = markers[markers.length - 1];
            if (lastMarkerData) {
                lastMarkerData.description = description;
                lastMarkerData.location = location;
                lastMarkerData.priority = priority;
                lastMarkerData.photo = photoBase64;
                
                // Atualizar o popup do marcador com as novas informações
                const typeLabels = { 
                    'metralha': 'Metralha', 
                    'entulho': 'Entulho', 
                    'mato-verde': 'Mato Verde', 
                    'mato-seco': 'Mato Seco' 
                };
                
                let priorityBadge = '';
                if (priority) {
                    const priorityColors = {
                        'baixa': '#48bb78',
                        'media': '#ed8936', 
                        'alta': '#f56565',
                        'urgente': '#e53e3e'
                    };
                    priorityBadge = `<span style="background: ${priorityColors[priority]}; color: white; padding: 0.2rem 0.5rem; border-radius: 10px; font-size: 0.8rem; margin: 0.5rem 0; display: inline-block;">${priority.charAt(0).toUpperCase() + priority.slice(1)}</span><br>`;
                }
                
                const newPopupContent = `
                    <div style="text-align: center; max-width: 200px;">
                        <h4>${typeLabels[lastMarkerData.type]}</h4>
                        <p><strong>${location}</strong></p>
                        ${priorityBadge}
                        <p style="font-size: 0.9rem;">${description}</p>
                        ${photoBase64 ? `<img src="${photoBase64}" style="max-width: 150px; height: auto; margin-top: 10px; border-radius: 5px;">` : ''}
                    </div>
                `;
                lastMarkerData.marker.setPopupContent(newPopupContent);
                updateReportsList();
                showNotification('Relatório enviado com sucesso!', 'info');
            }
            closeModal();
        }

        if (photoInput.files.length > 0) {
            const reader = new FileReader();
            reader.onload = function(event) {
                photoBase64 = event.target.result;
                processReport();
            };
            reader.readAsDataURL(photoInput.files[0]);
        } else {
            processReport();
        }
    });

    document.getElementById('addressInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchAddress();
        }
    });

    // Esconder botões de adicionar marcador por padrão (visíveis apenas para admin)
    const addMarkerButtons = document.querySelectorAll('.marker-btn.metralha-btn, .marker-btn.entulho-btn, .marker-btn.mato-verde-btn, .marker-btn.mato-seco-btn');
    addMarkerButtons.forEach(btn => btn.style.display = 'none');
    
    // Verificar se há login salvo ao carregar a página
    const savedAdminLogin = localStorage.getItem('adminLogin');
    const savedEmployeeLogin = localStorage.getItem('employeeLogin');
    
    if (savedAdminLogin) {
        setUserType('admin');
        showNotification('Login de administrador restaurado automaticamente', 'info');
    } else if (savedEmployeeLogin) {
        setUserType('employee');
        showNotification('Login de funcionário restaurado automaticamente', 'info');
    }
});




// Variável global para armazenar o marcador selecionado
let selectedMarker = null;

// Função para mostrar detalhes do marcador (Admin)
function showMarkerDetails(markerData) {
    if (currentUserType !== 'admin') {
        showNotification('Apenas administradores podem ver detalhes dos marcadores.', 'error');
        return;
    }
    
    selectedMarker = markerData;
    
    const detailsContent = document.getElementById('markerDetailsContent');
    detailsContent.innerHTML = `
        <div style="margin-bottom: 1rem;">
            <h4 style="color: ${getMarkerColor(markerData.type)}; margin-bottom: 0.5rem;">
                ${getTypeLabel(markerData.type)}
            </h4>
            <p><strong>ID:</strong> ${markerData.id}</p>
            <p><strong>Data/Hora:</strong> ${markerData.timestamp}</p>
            <p><strong>Coordenadas:</strong> ${markerData.latlng.lat.toFixed(6)}, ${markerData.latlng.lng.toFixed(6)}</p>
        </div>
        
        <div style="margin-bottom: 1rem;">
            <h5>Detalhes do Relatório:</h5>
            <p><strong>Localização:</strong> ${markerData.location || 'Não informado'}</p>
            <p><strong>Descrição:</strong> ${markerData.description || 'Não informado'}</p>
            <p><strong>Prioridade:</strong> ${markerData.priority || 'Não informado'}</p>
        </div>
        
        ${markerData.photo ? `
            <div style="margin-bottom: 1rem;">
                <h5>Foto:</h5>
                <img src="${markerData.photo}" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            </div>
        ` : ''}
        
        <div style="background: #f7fafc; padding: 1rem; border-radius: 8px; margin-top: 1rem;">
            <h5>Ações Administrativas:</h5>
            <p style="font-size: 0.9rem; color: #666;">Use os botões abaixo para gerenciar este marcador.</p>
        </div>
    `;
    
    document.getElementById('markerDetailsModal').style.display = 'block';
}

// Função para fechar modal de detalhes
function closeMarkerDetailsModal() {
    document.getElementById('markerDetailsModal').style.display = 'none';
    selectedMarker = null;
}

// Função para remover marcador selecionado
function removeMarker() {
    if (!selectedMarker) {
        showNotification('Nenhum marcador selecionado.', 'error');
        return;
    }
    
    if (currentUserType !== 'admin') {
        showNotification('Apenas administradores podem remover marcadores.', 'error');
        return;
    }
    
    {
        const index = markers.findIndex(m => m.id === selectedMarker.id);
        if (index !== -1) {
            map.removeLayer(markers[index].marker);
            markers.splice(index, 1);
            showNotification('Marcador removido com sucesso.', 'info');
            updateReportsList();
            closeMarkerDetailsModal();
        } else {
            showNotification('Erro ao remover marcador.', 'error');
        }
    }
}

// Função para marcar como concluído
function markAsCompleted() {
    if (!selectedMarker) {
        showNotification('Nenhum marcador selecionado.', 'error');
        return;
    }
    
    if (currentUserType !== 'admin') {
        showNotification('Apenas administradores podem marcar como concluído.', 'error');
        return;
    }
    
    {
        selectedMarker.status = 'completed';
        selectedMarker.completedAt = new Date().toLocaleString('pt-BR');
        
        // Atualizar a cor do marcador para indicar conclusão
        const completedIcon = L.divIcon({
            className: 'custom-marker',
            html: `<div style="background-color: #48bb78; width: 25px; height: 25px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3); opacity: 0.7;"></div>`,
            iconSize: [25, 25],
            iconAnchor: [12, 12]
        });
        
        selectedMarker.marker.setIcon(completedIcon);
        
        showNotification('Marcador marcado como concluído.', 'info');
        updateReportsList();
        closeMarkerDetailsModal();
    }
}

